async page => {
    await page.setViewportSize({ width: 900, height: 680 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setScrollbarsHidden', { hidden: false });

    async function open(port) {
        await page.goto('http://127.0.0.1:' + port);
        await page.getByRole('button', { name: 'Open The life of a UPLB student', exact: true }).click();
        const viewport = page.getByLabel('Map canvas');
        await viewport.waitFor();
        await page.addStyleTag({ content: '.studio-map-viewport::-webkit-scrollbar{width:16px;height:16px}.studio-map-viewport::-webkit-scrollbar-thumb{background:#555}.studio-map-viewport::-webkit-scrollbar-track{background:#ddd}' });
        await viewport.evaluate(node => {
            node.scrollTo(0, 0);
            window.captureCalls = [];
            const capture = node.setPointerCapture.bind(node);
            node.setPointerCapture = id => { window.captureCalls.push(id); capture(id); };
        });
        return viewport;
    }

    async function bounds(viewport) {
        return viewport.evaluate(node => {
            const box = node.getBoundingClientRect();
            return { x: box.x, y: box.y, width: node.clientWidth, height: node.clientHeight,
                gutterX: box.width - node.clientWidth, gutterY: box.height - node.clientHeight,
                scrollWidth: node.scrollWidth, scrollHeight: node.scrollHeight };
        });
    }

    async function scroll(viewport) {
        return viewport.evaluate(node => ({ x: node.scrollLeft, y: node.scrollTop, panning: node.hasAttribute('data-panning') }));
    }

    async function pressCanvas(viewport) {
        await viewport.evaluate(node => node.scrollTo(0, 0));
        const rect = await bounds(viewport);
        const x = rect.x + 220;
        const y = rect.y + 25;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 65, y, { steps: 3 });
        return { x, y };
    }

    async function missingRelease(viewport) {
        const { x, y } = await pressCanvas(viewport);
        const held = await scroll(viewport);
        await viewport.evaluate((node, position) => {
            node.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse',
                pointerId: window.captureCalls.at(-1), buttons: 0, clientX: position.x - 100, clientY: position.y }));
        }, { x, y });
        const released = await scroll(viewport);
        await page.mouse.up();
        return { before: held.x, after: released.x, active: released.panning };
    }

    const baseline = await open(33330);
    const old = await missingRelease(baseline);
    if (!(old.before > 0 && old.after > old.before)) throw new Error('Baseline did not reproduce stale dragging: ' + JSON.stringify(old));

    const fixed = await open(33331);
    const current = await missingRelease(fixed);
    if (!(current.before > 0 && current.after === current.before && !current.active)) {
        throw new Error('Map still drags with no button pressed: ' + JSON.stringify(current));
    }

    const { x, y } = await pressCanvas(fixed);
    await page.mouse.move(x - 90, 15, { steps: 3 });
    await page.mouse.up();
    const outside = await scroll(fixed);
    await page.mouse.move(x - 145, y + 10, { steps: 3 });
    if (JSON.stringify(outside) !== JSON.stringify(await scroll(fixed)) || outside.panning) throw new Error('Release outside stays captured');

    await pressCanvas(fixed);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const blurred = await scroll(fixed);
    await page.mouse.move(x - 120, y + 10, { steps: 3 });
    if (JSON.stringify(blurred) !== JSON.stringify(await scroll(fixed)) || blurred.panning) throw new Error('Window blur stays captured');
    await page.mouse.up();

    await fixed.evaluate(node => { node.scrollTo(0, 0); window.captureCalls.length = 0; });
    const rect = await bounds(fixed);
    if (rect.gutterX < 10 || rect.gutterY < 10) throw new Error('Expected visible scrollbar gutters: ' + JSON.stringify(rect));
    const thumbX = rect.x + Math.min(24, Math.max(8, rect.width ** 2 / rect.scrollWidth / 2));
    const trackY = rect.y + rect.height + rect.gutterY / 2;
    await page.mouse.move(thumbX, trackY);
    await page.mouse.down();
    await page.mouse.move(thumbX + 80, trackY, { steps: 4 });
    await page.mouse.up();
    const horizontal = await scroll(fixed);
    const trackX = rect.x + rect.width + rect.gutterX / 2;
    const thumbY = rect.y + Math.min(24, Math.max(8, rect.height ** 2 / rect.scrollHeight / 2));
    await page.mouse.move(trackX, thumbY);
    await page.mouse.down();
    await page.mouse.move(trackX, thumbY + 60, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const vertical = await scroll(fixed);
    if (horizontal.x <= 0 || vertical.y <= 0 || await page.evaluate(() => window.captureCalls.length)) {
        throw new Error('Native thumb check failed: ' + JSON.stringify({ horizontal, vertical, rect }));
    }
    await page.mouse.move(x, y + 15, { steps: 4 });
    await page.waitForTimeout(75);
    const moved = await scroll(fixed);
    if (JSON.stringify(vertical) !== JSON.stringify(moved)) throw new Error('Map follows the mouse after a scrollbar drag: ' + JSON.stringify({ vertical, moved }));

    return 'Reproduced the old stuck pan with the button released. Both native scrollbars work independently, and map panning stops on outside release or window blur.';
}
