/********************************************************************************
 * Copyright (c) 2026 EclipseSource and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License v. 2.0 which is available at
 * http://www.eclipse.org/legal/epl-2.0.
 *
 * This Source Code may also be made available under the following Secondary
 * Licenses when the conditions for such availability set forth in the Eclipse
 * Public License v. 2.0 are satisfied: GNU General Public License, version 2
 * with the GNU Classpath Exception which is available at
 * https://www.gnu.org/software/classpath/license.html.
 *
 * SPDX-License-Identifier: EPL-2.0 OR GPL-2.0 WITH Classpath-exception-2.0
 ********************************************************************************/
import { expect, test } from '@eclipse-glsp/playwright';

test.describe('A reopened diagram', () => {
    test('handles commands right after its viewport was restored', async ({ integration }) => {
        const page = integration.page;
        const graph = page.locator('div.sprotty:not(.sprotty-hidden) svg.sprotty-graph');
        const nodes = graph.locator('.sprotty-node');
        await expect(nodes.first()).toBeVisible();

        // Change the viewport, so that closing stores it and reopening restores it
        const box = (await graph.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.wheel(0, -60);

        const tab = page.locator('.lm-TabBar-tab', { hasText: 'example1.wf' });
        await tab.locator('.lm-TabBar-tabCloseIcon').click();
        await expect(tab).toHaveCount(0);

        // The line suffix avoids eclipse-glsp/glsp#1832 on versions without its fix
        await page.keyboard.press('ControlOrMeta+P');
        await page.locator('.quick-input-widget input').fill('example1.wf:1');
        await page.locator('.quick-input-list .monaco-list-row', { hasText: 'example1.wf' }).first().waitFor();
        await page.keyboard.press('Enter');
        await page.waitForFunction(
            () => {
                const transform = document
                    .querySelector('div.sprotty:not(.sprotty-hidden) svg.sprotty-graph > g')
                    ?.getAttribute('transform');
                return transform && transform !== 'scale(1) translate(0,0)';
            },
            undefined,
            { polling: 'raf' }
        );
        // Before the fix the restore animated, and the select-all only ran once it ended, after the delete
        await page.keyboard.press('ControlOrMeta+A');
        await page.keyboard.press('Delete');

        // Fit to screen, since nodes outside the viewport are not rendered
        await page.keyboard.press('Alt+F');
        await expect(nodes).toHaveCount(0);
    });
});
