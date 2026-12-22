// Opens the local block editor logged in, for scripts that need wp.blocks.
import { chromium } from 'playwright';
export async function openEditor(base = 'http://localhost:8888') {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(base + '/wp-login.php');
  await page.fill('#user_login', 'admin');
  await page.fill('#user_pass', 'password');
  await page.click('#wp-submit');
  await page.waitForURL(/wp-admin/);
  await page.goto(base + '/wp-admin/post-new.php?post_type=page');
  await page.waitForFunction(() => window.wp && wp.blocks && wp.blocks.getBlockTypes().length > 50, null, { timeout: 60000 });
  return { browser, page };
}
