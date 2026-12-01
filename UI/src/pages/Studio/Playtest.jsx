import React, { useEffect, useRef } from 'react';
import { mountPlayer, playerStyles } from '../../../../API/player/runtime.mjs';

export function PlaytestDialog({ open, onClose, onInline, onNewTab }) {
    const dialog = useRef(null);

    useEffect(() => {
        if (open) dialog.current.showModal();
        else if (dialog.current.open) dialog.current.close();
    }, [open]);

    return <dialog ref={dialog} className="studio-play-dialog" aria-labelledby="play-from-start-title" onClose={onClose}>
        <h2 id="play-from-start-title">Play from start</h2>
        <div className="studio-play-options">
            <button type="button" className="studio-primary" onClick={onInline}>Play inside the app</button>
            <button type="button" onClick={onNewTab}>Open in new tab</button>
        </div>
        <form method="dialog"><button>Cancel</button></form>
    </dialog>;
}

export default function Playtest({ preview, busy, onNewTab, onClose }) {
    const panel = useRef(null);
    const host = useRef(null);

    useEffect(() => {
        const shadow = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });
        const style = document.createElement('style');
        style.textContent = playerStyles;
        const player = document.createElement('div');
        player.className = 'textsim-player';
        const root = document.createElement('main');
        player.append(root);
        shadow.replaceChildren(style, player);
        mountPlayer(root, preview.story, {
            start: preview.start,
            debug: true,
            onScene: () => panel.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
        });
        return () => shadow.replaceChildren();
    }, [preview]);

    return <section className="studio-card" aria-label="Playtest" ref={panel}>
        <div className="studio-row studio-between">
            <h2>Playtest</h2>
            <div className="studio-row">
                <button type="button" disabled={busy} onClick={onNewTab}>Open in new tab</button>
                <button type="button" onClick={onClose}>Close playtest</button>
            </div>
        </div>
        <div className="studio-playtest" ref={host} />
    </section>;
}
