async page => {
    await page.setViewportSize({ width: 900, height: 680 });
    await page.goto('http://127.0.0.1:33330');
    await page.getByRole('button', { name: 'Open The life of a UPLB student', exact: true }).click();
    const viewport = page.getByLabel('Map canvas');
    await viewport.waitFor();
    await page.addStyleTag({ content: '.studio-map-viewport::-webkit-scrollbar{width:16px;height:16px}.studio-map-viewport::-webkit-scrollbar-thumb{background:#555}.studio-map-viewport::-webkit-scrollbar-track{background:#ddd}' });
    await viewport.evaluate(node => {
        node.scrollLeft = 0;
        node.scrollTop = 0;
        window.captureCalls = [];
        const capture = node.setPointerCapture.bind(node);
        node.setPointerCapture = id => {
            window.captureCalls.push(id);
            capture(id);
        };
    });
    const rect = await viewport.evaluate(node => {
        const box = node.getBoundingClientRect();
        return { x: box.x, y: box.y, h: box.height, w: box.width,
            clientWidth: node.clientWidth, clientHeight: node.clientHeight, scrollWidth: node.scrollWidth, scrollHeight: node.scrollHeight };
    });
    if (rect.scrollWidth <= rect.clientWidth || rect.scrollHeight <= rect.clientHeight) throw new Error('Fixture needs both scrollbars: ' + JSON.stringify(rect));
    const x = rect.x + Math.min(30, rect.clientWidth ** 2 / rect.scrollWidth / 2);
    const y = rect.y + rect.clientHeight + 7;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 4 });
    await page.mouse.up();
    return { nativeDragCaptureCalls: await page.evaluate(() => window.captureCalls.length), nativeScrollLeft: await viewport.evaluate(node => node.scrollLeft) };
}
