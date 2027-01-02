import type { WindowMessage } from "./types";

const NAME = "slides-unleashed";

/** With what it takes to find the other window */
interface Envelope extends WindowMessage {
    [NAME]?: string;
    ping?: string;
    answer?: string;
}

/**
 * Messages between the windows of one deck. `role` is what this one shows.
 * Pages from a folder cannot use a channel, so there only windows that opened
 * each other are connected.
 */
export function createLink(
    role: string,
    onMessage: (message: WindowMessage) => void,
) {
    const topic = window.location.pathname;
    const isFile = window.location.protocol === "file:";
    const channel = isFile ? null : new BroadcastChannel(`${NAME}:${topic}`);
    const peers = new Set<Window>(
        window.opener ? [window.opener as Window] : [],
    );
    let onAnswer = () => {};
    const receive = ({ data, source }: MessageEvent<Envelope>) => {
        if (data?.[NAME] !== topic || source === window) return;
        if (source) peers.add(source as Window);
        if (data.ping) {
            if (data.ping !== role) send({ answer: role });
        } else if (data.answer) {
            if (data.answer !== role) onAnswer();
        } else onMessage(data);
    };
    if (channel) channel.onmessage = receive;
    else window.addEventListener("message", receive);

    function send(message: Envelope): void {
        const data = { ...message, [NAME]: topic };
        if (channel) channel.postMessage(data);
        else for (const peer of peers) peer.postMessage(data, "*");
    }

    return {
        send,
        /** Open the other window. Returns false when it is open already. */
        async open(address: string): Promise<boolean> {
            if (!channel) {
                const peer = window.open(address, NAME, "popup");
                if (peer) peers.add(peer);
                return true;
            }
            const isOpen = await new Promise<boolean>((resolve) => {
                onAnswer = () => resolve(true);
                window.setTimeout(resolve, 200, false);
                send({ ping: role });
            });
            if (isOpen) return false;
            // With `noopener` it runs on its own, so it cannot slow this one.
            const size = "width=1280,height=800";
            window.open(address, "_blank", `popup,noopener,${size}`);
            return true;
        },
    };
}

/** Address of this page with other parameters, and the current slide. */
export function addressWith(parameters: object): string {
    const url = new URL(window.location.href);
    url.search = new URLSearchParams(Object.entries(parameters))
        .toString()
        .replace(/=(?=&|$)/g, "");
    return url.href;
}
