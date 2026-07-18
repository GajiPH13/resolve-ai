import { expect, test, type Page } from '@playwright/test';

type MailpitList = { messages: { ID: string; To: { Address: string }[] }[] };
type MailpitMessage = { Text: string; HTML: string };

async function waitForMail(page: Page, email: string): Promise<string> {
  await expect
    .poll(
      async () => {
        const response = await page.request.get('http://localhost:8025/api/v1/messages');
        const data = (await response.json()) as MailpitList;
        return data.messages.some((message) =>
          message.To.some((recipient) => recipient.Address === email),
        );
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const list = (await (
    await page.request.get('http://localhost:8025/api/v1/messages')
  ).json()) as MailpitList;
  const message = list.messages.find((item) =>
    item.To.some((recipient) => recipient.Address === email),
  );
  if (!message) throw new Error('Expected authentication email');
  const detail = (await (
    await page.request.get(`http://localhost:8025/api/v1/message/${message.ID}`)
  ).json()) as MailpitMessage;
  const match = /https?:\/\/[^\s<"]+/.exec(`${detail.Text}\n${detail.HTML}`);
  if (!match) throw new Error('Authentication email did not contain a link');
  return match[0].replaceAll('&amp;', '&');
}

test('registers, verifies, signs in, protects the profile, and signs out', async ({ page }) => {
  const email = `playwright-${String(Date.now())}@example.test`;
  const password = 'Playwright-password-2026!';
  await page.goto('/register', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Name').fill('Playwright User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status')).toContainText('verification email');
  await page.goto(await waitForMail(page, email));
  await expect(page.getByRole('heading', { name: 'Email verified' })).toBeVisible();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/security$/);
  await expect(page.getByRole('heading', { name: 'Security' })).toBeVisible();
  await page.getByRole('link', { name: 'Organizations' }).click();
  await page.getByLabel('Name').fill('Playwright Organization');
  await page.getByLabel('URL slug').fill(`playwright-${String(Date.now())}`);
  await page.getByRole('button', { name: 'Create organization' }).click();
  await expect(page).toHaveURL(/\/org\/[0-9a-f-]+\/settings$/);
  await expect(page.getByRole('heading', { name: 'Playwright Organization' })).toBeVisible();
  await page.getByLabel('Support email').fill('support@example.test');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  const organizationUrl = page.url();
  const organizationId = /\/org\/([^/]+)\//.exec(organizationUrl)?.[1];
  if (!organizationId) throw new Error('Expected organization identifier');
  await page.goto(`/org/${organizationId}/knowledge`);
  await page.getByLabel('Title').fill('Playwright refund policy');
  await page.getByLabel('PDF or text file').setInputFiles({
    name: 'refund-policy.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Refunds are available within 30 days.'),
  });
  await page.getByRole('button', { name: 'Upload', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('queued');
  await expect(page.getByText(/Playwright refund policy/)).toBeVisible();
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText(/inactive/)).toBeVisible();
  await page.goto(`/org/${organizationId}/tickets`);
  await page.getByLabel('Subject').fill('Cannot access billing');
  await page.getByLabel('Description').fill('The billing page returns an unexpected error.');
  await page.getByRole('button', { name: 'Create ticket' }).click();
  await expect(page.getByRole('heading', { name: 'Cannot access billing' })).toBeVisible();
  await page.getByLabel('Message').fill('We are investigating this issue.');
  await page.getByRole('button', { name: 'Add message' }).click();
  await expect(page.getByText('We are investigating this issue.')).toBeVisible();
  await page.getByLabel('Ticket status').selectOption('triaged');
  await expect(page.getByRole('status')).toContainText('status updated');
  await page.goto('/security');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/security');
  await expect(page).toHaveURL(/\/login\?next=%2Fsecurity$/);
});

test('does not accept unsafe post-login redirects', async ({ page }) => {
  await page.goto('/login?next=https%3A%2F%2Fevil.example');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page).toHaveURL(/localhost:3000\/login/);
});
