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

test.describe('Quick file open', () => {
    test('opens a diagram without a line suffix', async ({ integration }) => {
        const page = integration.page;
        const tab = page.locator('.lm-TabBar-tab', { hasText: 'example1.wf' });
        await tab.locator('.lm-TabBar-tabCloseIcon').click();
        await expect(tab).toHaveCount(0);

        await page.keyboard.press('ControlOrMeta+P');
        await page.locator('.quick-input-widget input').fill('example1.wf');
        await page.locator('.quick-input-list .monaco-list-row', { hasText: 'example1.wf' }).first().waitFor();
        await page.keyboard.press('Enter');

        await expect(tab).toBeVisible();
        await expect(page.locator('.lm-TabBar-tab.lm-mod-current', { hasText: 'example1.wf' })).toBeVisible();
        // Before the fix the open rejected right after the widget was shown and Theia reported it.
        await page.waitForTimeout(2000);
        await expect(page.locator('.theia-notification-toasts', { hasText: 'Unable to open' })).toHaveCount(0);
    });
});
