import type { HiddenPage } from "../platform/slidePictures";

/** The part of Electron that is used here. Obsidian passes it on. */
interface ElectronWindow {
    loadURL(url: string): Promise<void>;
    isDestroyed(): boolean;
    destroy(): void;
    webContents: {
        setAudioMuted(muted: boolean): void;
        /** Draw again. */
        invalidate(): void;
        debugger: {
            attach(): void;
            sendCommand(
                method: string,
                params?: Record<string, unknown>,
            ): Promise<Record<string, unknown>>;
        };
    };
}
interface Electron {
    remote?: {
        BrowserWindow: new (options: Record<string, unknown>) => ElectronWindow;
        getCurrentWindow(): ElectronWindow;
    };
}

/** A page that nobody sees, to take pictures of slides. */
export class HiddenWindow implements HiddenPage {
    private constructor(private readonly window: ElectronWindow) {}

    static async open(url: string): Promise<HiddenWindow> {
        const load = (window as { require?: (name: string) => unknown })
            .require;
        const remote = (load?.("electron") as Electron | undefined)?.remote;
        if (!remote) throw new Error("This Obsidian has no hidden windows");
        const page = new HiddenWindow(
            new remote.BrowserWindow({
                show: false,
                // So that it never outlives Obsidian.
                parent: remote.getCurrentWindow(),
                width: 1600,
                height: 900,
                webPreferences: {
                    // A window that is only hidden does not draw.
                    offscreen: true,
                    backgroundThrottling: false,
                    // Without a name that is kept, nothing is stored.
                    partition: "slides-unleashed-pictures",
                },
            }),
        );
        try {
            page.window.webContents.setAudioMuted(true);
            page.window.webContents.debugger.attach();
            await page.window.loadURL(url);
        } catch (error) {
            page.close();
            throw error;
        }
        return page;
    }

    send(
        method: string,
        params: Record<string, unknown> = {},
    ): Promise<Record<string, unknown>> {
        return this.window.webContents.debugger.sendCommand(method, params);
    }

    async evaluate<T>(expression: string): Promise<T> {
        const { result } = await this.send("Runtime.evaluate", {
            expression,
            awaitPromise: true,
            returnByValue: true,
        });
        return (result as { value: T }).value;
    }

    async picture(format: "png" | "webp" = "png"): Promise<Buffer> {
        // It waits for the next frame, which a still page may never draw.
        const timer = window.setInterval(() => {
            if (!this.window.isDestroyed()) {
                this.window.webContents.invalidate();
            }
        }, 100);
        try {
            const { data } = await this.send("Page.captureScreenshot", {
                format,
                ...(format === "webp" ? { quality: 82 } : {}),
            });
            return Buffer.from(data as string, "base64");
        } finally {
            window.clearInterval(timer);
        }
    }

    close(): void {
        if (!this.window.isDestroyed()) this.window.destroy();
    }
}
