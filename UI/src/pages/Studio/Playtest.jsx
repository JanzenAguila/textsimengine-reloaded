import React, { useEffect, useRef } from 'react';
import { mountPlayer, playerStyles } from '../../../../API/player/runtime.mjs';

export default function Playtest({ preview, onClose }) {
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
            <button type="button" onClick={onClose}>Close playtest</button>
        </div>
        <div className="studio-playtest" ref={host} />
    </section>;
}
