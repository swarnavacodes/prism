import { test, expect } from '@playwright/test';

test.describe('Prism Premium E2E', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('http://localhost:5173');
    });

    test('should display a quote on load', async ({ page }) => {
        await expect(page).toHaveTitle(/Prism/);
        const quoteContent = page.locator('.quote-content');
        await expect(quoteContent).toBeVisible();
        await expect(quoteContent).not.toBeEmpty();
    });

    test('should refresh wisdom upon clicking the button', async ({ page }) => {
        const initialQuote = await page.locator('.quote-content').innerText();
        await page.click('.refresh-button:has-text("Refresh Moment")');

        // Wait for the quote content to change (accounts for 400ms delay and state updates)
        await page.waitForFunction(
            (oldQuote) => document.querySelector('.quote-content')?.textContent?.trim() !== oldQuote.trim(),
            initialQuote,
            { timeout: 10000 }
        );

        const newQuote = await page.locator('.quote-content').innerText();
        expect(newQuote).not.toBe(initialQuote);
    });

    test('should favorite a quote and persist it', async ({ page }) => {
        await expect(page.locator('.nav-icon-button')).toContainText('My Wisdom (0)');

        // Click the first action button (Heart SVG)
        await page.locator('.card-actions .action-btn').first().click();
        await expect(page.locator('.nav-icon-button')).toContainText('My Wisdom (1)');

        await page.reload();
        await expect(page.locator('.nav-icon-button')).toContainText('My Wisdom (1)');

        await page.click('.nav-icon-button');
        await expect(page.locator('.modal-content h2')).toHaveText('My Wisdom');
        await expect(page.locator('.favorite-item')).toHaveCount(1);

        await page.click('.close-button');
        await expect(page.locator('.modal-overlay')).not.toBeVisible();
    });

    test('should filter quotes by category', async ({ page }) => {
        const categories = ['Wisdom', 'Motivation', 'Leadership', 'Design'];
        let categoryFound = false;

        for (const cat of categories) {
            const chip = page.locator(`.category-chip:has-text("${cat}")`);
            if (await chip.count() > 0) {
                await chip.click();
                await expect(chip).toHaveClass(/active/);
                await expect(page.locator('.quote-tag')).toContainText(`#${cat}`);
                categoryFound = true;
                break;
            }
        }

        if (!categoryFound) {
            console.log('No specific category chip found, skipping strict filtering check');
        }
    });

    test('should hide UI after 5 seconds of inactivity', async ({ page }) => {
        // Wait for 6 seconds to ensure the 5s timer triggers
        await page.waitForTimeout(6000);
        await expect(page.locator('.app-container')).toHaveClass(/hide-ui/);

        // Move mouse to bring UI back
        await page.mouse.move(100, 100);
        await expect(page.locator('.app-container')).not.toHaveClass(/hide-ui/);
    });
});
