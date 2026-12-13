import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UnrecognizedActionError } from 'next/dist/client/components/unrecognized-action-error';
import { unstable_isUnrecognizedActionError } from 'next/navigation';
import postcss, { type AtRule, type Rule } from 'postcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_STATUS,
  REVIEWS_ADMIN_PATH,
  isReviewStatus,
  moderationMessage,
  parseStatusFilter,
  reviewsHref,
  statusActions,
  touchesPublicPage,
} from '@/app/(admin)/dashboard/reviews/queue';
import { submitReaderReview } from '@/components/phones/reviews/actions';
import {
  INITIAL_REVIEW_FORM_STATE,
  PAGE_UPDATED_MESSAGE,
  REVIEW_FIELDS,
  SEND_FAILED_MESSAGE,
  bodyLengthHint,
  failedSendState,
  reviewFormValues,
  shouldAnnounceLength,
  type ReviewFormState,
} from '@/components/phones/reviews/form-state';
import {
  MAX_RATING,
  RATING_WORDS,
  nameInitial,
  ratingCountLabel,
  ratingDistribution,
  ratingLabel,
  starFillPercent,
} from '@/components/phones/reviews/rating';
import {
  readReviewSubmission,
  reviewFieldErrors,
  tidyLine,
  tidyParagraphs,
  waitText,
} from '@/components/phones/reviews/submission';
import { setReaderReviewStatus } from '@/lib/phones/moderation';
import { readerReviewInputSchema } from '@/lib/phones/schema';
import { READER_REVIEW_LIMITS, READER_REVIEW_STATUSES } from '@/lib/phones/types';
import { reviewGlobalRateLimiter, reviewRateLimiter } from '@/lib/rate-limit';
import { firstErrors } from '@/lib/validation';

/*
 * The Server Action and the moderation mutations run against fakes of the
 * database, the request headers and the logger; everything else is the real
 * code.
 */
const mocks = vi.hoisted(() => ({
  requestHeaders: { current: new Headers() },
  phone: { findFirst: vi.fn() },
  phoneReview: { create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
}));

vi.mock('@/lib/prisma', () => ({ prisma: { phone: mocks.phone, phoneReview: mocks.phoneReview } }));
vi.mock('next/headers', () => ({ headers: async () => mocks.requestHeaders.current }));
vi.mock('@/lib/logger', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
});

const PHONE_ID = '3f8a1c2e-9b4d-4e6f-8a1b-2c3d4e5f6a7b';
const REVIEW_ID = '9d2c4b1a-7e6f-4a5b-8c9d-0e1f2a3b4c5d';
const GOOD_BODY = 'Battery easily lasts a full day and the zoom camera is superb.';

function form(fields: Record<string, string | Blob>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe('rating display helpers', () => {
  it('labels rating counts with Indian digit grouping', () => {
    expect(ratingCountLabel(0)).toBe('0 ratings');
    expect(ratingCountLabel(1)).toBe('1 rating');
    expect(ratingCountLabel(1_250)).toBe('1,250 ratings');
    expect(ratingCountLabel(125_000)).toBe('1,25,000 ratings');
  });

  it('writes the text equivalent of a star row', () => {
    expect(ratingLabel(4)).toBe('Rated 4 out of 5 stars');
    expect(ratingLabel(4.2)).toBe('Rated 4.2 out of 5 stars');
    expect(ratingLabel(1)).toBe('Rated 1 out of 5 stars');
  });

  it('fills stars in proportion to the rating, clamped to the row', () => {
    expect(starFillPercent(4.2)).toBe(84);
    expect(starFillPercent(3.33)).toBe(66.6);
    expect(starFillPercent(MAX_RATING)).toBe(100);
    expect(starFillPercent(0)).toBe(0);
    expect(starFillPercent(9)).toBe(100);
    expect(starFillPercent(-2)).toBe(0);
    expect(starFillPercent(Number.NaN)).toBe(0);
  });

  it('lists the distribution from 5 stars down with each share of the total', () => {
    // distribution: index 0 = 1 star.
    expect(ratingDistribution({ distribution: [1, 0, 2, 3, 4] })).toEqual([
      { stars: 5, count: 4, share: 0.4 },
      { stars: 4, count: 3, share: 0.3 },
      { stars: 3, count: 2, share: 0.2 },
      { stars: 2, count: 0, share: 0 },
      { stars: 1, count: 1, share: 0.1 },
    ]);
    expect(ratingDistribution({ distribution: [0, 0, 1, 1, 1] }).map((row) => row.share)).toEqual([
      0.333, 0.333, 0.333, 0, 0,
    ]);
  });

  it('draws empty bars when there are no ratings', () => {
    const rows = ratingDistribution({ distribution: [0, 0, 0, 0, 0] });
    expect(rows.map((row) => row.stars)).toEqual([5, 4, 3, 2, 1]);
    expect(rows.every((row) => row.count === 0 && row.share === 0)).toBe(true);
  });

  it('has a word for every star', () => {
    expect(RATING_WORDS).toHaveLength(MAX_RATING);
    expect(RATING_WORDS[0]).toBe('Poor');
    expect(RATING_WORDS[4]).toBe('Excellent');
  });

  it('takes the first whole character of a name for the avatar', () => {
    expect(nameInitial('asha')).toBe('A');
    expect(nameInitial('  rahul  ')).toBe('R');
    expect(nameInitial('e\u0301mile')).toBe('E\u0301');
    expect(nameInitial('👩\u200D💻 Dev')).toBe('👩\u200D💻');
    expect(nameInitial('   ')).toBe('?');
  });
});

describe('review form state', () => {
  it('orders fields as on the page, so focus goes to the first error', () => {
    expect(REVIEW_FIELDS).toEqual(['rating', 'title', 'body', 'name']);
    expect(INITIAL_REVIEW_FORM_STATE).toEqual({ status: 'idle' });
  });

  it('counts what the review still needs, then what is left', () => {
    const { bodyMin, bodyMax } = READER_REVIEW_LIMITS;
    expect(bodyLengthHint('')).toBe('30 to 2,000 characters');
    expect(bodyLengthHint('    ')).toBe('30 to 2,000 characters');
    expect(bodyLengthHint('a'.repeat(10))).toBe('20 characters more needed');
    expect(bodyLengthHint('a'.repeat(bodyMin - 1))).toBe('1 character more needed');
    // Spaces at the ends do not count towards the minimum, as on the server.
    expect(bodyLengthHint(`  ${'a'.repeat(bodyMin - 1)}  `)).toBe('1 character more needed');
    expect(bodyLengthHint('a'.repeat(bodyMin))).toBe('1,970 characters left');
    expect(bodyLengthHint('a'.repeat(bodyMax - 1))).toBe('1 character left');
    expect(bodyLengthHint('a'.repeat(bodyMax))).toBe('0 characters left');
    expect(bodyLengthHint('a'.repeat(bodyMax + 5))).toBe('5 characters over the limit');
  });

  it('announces the length only while too short or close to the limit', () => {
    expect(shouldAnnounceLength('')).toBe(false);
    expect(shouldAnnounceLength('Too short')).toBe(true);
    expect(shouldAnnounceLength('a'.repeat(100))).toBe(false);
    expect(shouldAnnounceLength('a'.repeat(1_799))).toBe(false);
    expect(shouldAnnounceLength('a'.repeat(1_800))).toBe(true);
  });
});

describe('review form after a failed send', () => {
  it('reads the visible fields back from the form, without the honeypot or the phone id', () => {
    const values = reviewFormValues(
      form({ phoneId: PHONE_ID, rating: '4', title: 'Great zoom', body: 'One\r\nTwo', name: 'Asha', website: '' }),
    );
    expect(values).toEqual({ rating: '4', title: 'Great zoom', body: 'One\r\nTwo', name: 'Asha' });
    // No star chosen, and a file where text belongs: empty, as the form would show them.
    expect(reviewFormValues(form({ name: new Blob(['Asha']) }))).toEqual({ rating: '', title: '', body: '', name: '' });
  });

  it('comes back as an error that keeps the text, so the fields refill and focus goes to the message', () => {
    const values = { rating: '5', title: '', body: GOOD_BODY, name: 'Asha' };
    expect(failedSendState(values, false)).toEqual({ status: 'error', message: SEND_FAILED_MESSAGE, values });
    expect(failedSendState(values, true)).toEqual({ status: 'error', message: PAGE_UPDATED_MESSAGE, values });
    // With no field at fault, the form moves focus to the message, which says what to do next.
    expect(failedSendState(values, false).fieldErrors).toBeUndefined();
    expect(SEND_FAILED_MESSAGE).toContain('send it again');
    expect(PAGE_UPDATED_MESSAGE).toContain('reload the page');
  });

  it('can tell a deploy since the page loaded from a network failure, as Next.js reports them', () => {
    // What Next's action reducer throws when the server no longer knows the action's id.
    const unknownAction = new UnrecognizedActionError('Server Action "abc" was not found on the server.');
    expect(unstable_isUnrecognizedActionError(unknownAction)).toBe(true);
    expect(unstable_isUnrecognizedActionError(new TypeError('Failed to fetch'))).toBe(false);
    expect(unstable_isUnrecognizedActionError(new Error('An unexpected response was received from the server.'))).toBe(
      false,
    );
  });
});

describe('review submission parsing', () => {
  it('keeps the raw values for the echo and tidies a copy for validation', () => {
    const submission = readReviewSubmission(
      form({
        phoneId: ` ${PHONE_ID} `,
        rating: ' 4 ',
        title: '  Great\n zoom ',
        body: 'First line\r\nSecond line',
        name: ' Asha \t K ',
        website: '',
      }),
    );
    expect(submission.isBot).toBe(false);
    expect(submission.values).toEqual({
      rating: ' 4 ',
      title: '  Great\n zoom ',
      body: 'First line\r\nSecond line',
      name: ' Asha \t K ',
    });
    expect(submission.input).toEqual({
      phoneId: PHONE_ID,
      rating: '4',
      title: ' Great zoom ',
      body: 'First line\nSecond line',
      name: ' Asha K ',
    });
  });

  it('flags a filled honeypot as a bot', () => {
    expect(readReviewSubmission(form({ website: 'https://spam.example' })).isBot).toBe(true);
    expect(readReviewSubmission(form({ website: '   ' })).isBot).toBe(false);
    expect(readReviewSubmission(form({})).isBot).toBe(false);
  });

  it('treats missing and file fields as empty and bounds very long ones', () => {
    const submission = readReviewSubmission(form({ body: 'x'.repeat(10_000), name: new Blob(['Asha']) }));
    expect(submission.values.body).toHaveLength(6_000);
    expect(submission.values.name).toBe('');
    expect(submission.values.rating).toBe('');
    expect(submission.input.phoneId).toBe('');
  });

  it('removes hidden control and direction-override characters but keeps joiners', () => {
    expect(tidyLine('Great\u0000 phone\u202E')).toBe('Great phone');
    expect(tidyLine('Asha\u2066\u2069 K')).toBe('Asha K');
    expect(tidyLine('क्ष\u200D')).toBe('क्ष\u200D');
    expect(tidyParagraphs('Bell\u0007 rings\u0085')).toBe('Bell rings');
  });

  it('normalises line endings, keeps tabs and caps blank lines at one', () => {
    expect(tidyParagraphs('One\r\nTwo\rThree')).toBe('One\nTwo\nThree');
    expect(tidyParagraphs('A\n\nB')).toBe('A\n\nB');
    expect(tidyParagraphs('A\n\n\n\nB')).toBe('A\n\nB');
    expect(tidyParagraphs('A\n \n\t\n B')).toBe('A\n\nB');
    expect(tidyParagraphs('Col 1\tCol 2')).toBe('Col 1\tCol 2');
  });

  it('does not count Windows line endings twice against the length limit', () => {
    // 20 lines of 99 letters + CRLF: 2,020 characters as submitted, 1,999 once tidied and trimmed.
    const body = `${'a'.repeat(99)}\r\n`.repeat(20);
    expect(body.length).toBeGreaterThan(READER_REVIEW_LIMITS.bodyMax);
    const { input } = readReviewSubmission(form({ phoneId: PHONE_ID, rating: '5', name: 'Asha', body }));
    const parsed = readerReviewInputSchema.safeParse(input);
    expect(parsed.success).toBe(true);
  });

  it('produces input the shared schema accepts, with a blank title left out', () => {
    const { input } = readReviewSubmission(
      form({ phoneId: PHONE_ID, rating: '5', title: '   ', body: `  ${GOOD_BODY}  `, name: '  Asha  ' }),
    );
    expect(readerReviewInputSchema.parse(input)).toEqual({
      phoneId: PHONE_ID,
      rating: 5,
      title: undefined,
      body: GOOD_BODY,
      name: 'Asha',
    });
  });
});

describe('reviewFieldErrors', () => {
  it('keeps only the errors shown beside the form fields', () => {
    expect(
      reviewFieldErrors({ phoneId: 'Invalid phone id.', body: 'Too short.', name: 'Enter a name.', extra: 'x' }),
    ).toEqual({ body: 'Too short.', name: 'Enter a name.' });
    expect(reviewFieldErrors({})).toEqual({});
  });

  it('maps schema errors for every visible field', () => {
    const { input } = readReviewSubmission(form({ phoneId: 'nope', rating: '', body: 'Too short', name: ' ' }));
    const parsed = readerReviewInputSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const errors = reviewFieldErrors(firstErrors(parsed.error));
    expect(Object.keys(errors).sort()).toEqual(['body', 'name', 'rating']);
    expect(errors.rating).toBe('Choose a rating from 1 to 5 stars.');
  });
});

describe('submitReaderReview rate limit', () => {
  beforeEach(() => {
    vi.stubEnv('TRUSTED_PROXY_HOPS', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function send(forwardedFor: string): Promise<ReviewFormState> {
    mocks.requestHeaders.current = new Headers({ 'x-forwarded-for': forwardedFor });
    return submitReaderReview(
      INITIAL_REVIEW_FORM_STATE,
      form({ phoneId: PHONE_ID, rating: '5', body: GOOD_BODY, name: 'Asha' }),
    );
  }

  // The address itself is tested in tests/unit/client-address.test.ts.
  it('keys on the trusted X-Forwarded-For entry, so entries a client adds on the left earn no fresh limit', async () => {
    mocks.phone.findFirst.mockResolvedValue({ id: PHONE_ID });
    mocks.phoneReview.create.mockResolvedValue({ id: REVIEW_ID });
    for (const spoofed of ['198.51.100.1', '198.51.100.2', '198.51.100.3']) {
      expect(await send(`${spoofed}, 203.0.113.60`)).toEqual({ status: 'success' });
    }
    const blocked = await send('198.51.100.4, 203.0.113.60');
    expect(blocked.status).toBe('error');
    expect(blocked.message).toMatch(/^You have sent several reviews in a short time\. Wait 10 minutes/);
    // The text comes back, and nothing more was saved.
    expect(blocked.values?.body).toBe(GOOD_BODY);
    expect(mocks.phoneReview.create).toHaveBeenCalledTimes(3);
    // Another reader is unaffected.
    expect(await send('198.51.100.4, 203.0.113.61')).toEqual({ status: 'success' });
  });
});

describe('waitText', () => {
  it('rounds the wait up to whole minutes', () => {
    expect(waitText(0)).toBe('Wait a minute');
    expect(waitText(30_000)).toBe('Wait a minute');
    expect(waitText(60_000)).toBe('Wait a minute');
    expect(waitText(60_001)).toBe('Wait 2 minutes');
    expect(waitText(600_000)).toBe('Wait 10 minutes');
  });
});

describe('moderation queue helpers', () => {
  it('opens on pending reviews and ignores unknown filters', () => {
    expect(DEFAULT_STATUS).toBe('pending');
    expect(parseStatusFilter(undefined)).toBe('pending');
    expect(parseStatusFilter('approved')).toBe('approved');
    expect(parseStatusFilter(['rejected', 'approved'])).toBe('rejected');
    expect(parseStatusFilter('APPROVED')).toBe('pending');
    expect(parseStatusFilter('spam')).toBe('pending');
    expect(isReviewStatus('rejected')).toBe(true);
    expect(isReviewStatus('')).toBe(false);
    expect(isReviewStatus(1)).toBe(false);
  });

  it('gives every tab and page exactly one URL', () => {
    expect(reviewsHref('pending')).toBe(REVIEWS_ADMIN_PATH);
    expect(reviewsHref('pending', 1)).toBe('/dashboard/reviews');
    expect(reviewsHref('approved')).toBe('/dashboard/reviews?status=approved');
    expect(reviewsHref('pending', 2)).toBe('/dashboard/reviews?page=2');
    expect(reviewsHref('rejected', 3)).toBe('/dashboard/reviews?status=rejected&page=3');
  });

  it('offers approve and reject for pending reviews and a reversal for decided ones', () => {
    expect(statusActions('pending')).toEqual(['approved', 'rejected']);
    expect(statusActions('approved')).toEqual(['rejected']);
    expect(statusActions('rejected')).toEqual(['approved']);
    for (const status of READER_REVIEW_STATUSES) expect(statusActions(status)).not.toContain(status);
  });

  it('purges public pages whenever a change touches an approved review', () => {
    const touches = (previous: string, next: 'pending' | 'approved' | 'rejected' | null) =>
      touchesPublicPage({ phonePublished: true, previous, next });
    expect(touches('pending', 'approved')).toBe(true);
    expect(touches('rejected', 'approved')).toBe(true);
    expect(touches('approved', 'rejected')).toBe(true);
    expect(touches('approved', 'pending')).toBe(true);
    expect(touches('approved', null)).toBe(true);
    expect(touches('pending', 'rejected')).toBe(false);
    expect(touches('rejected', 'pending')).toBe(false);
    expect(touches('pending', null)).toBe(false);
    expect(touches('rejected', null)).toBe(false);
    expect(touches('approved', 'approved')).toBe(false);
    // Draft phones too: harmless, and nothing stale is left if the phone is published later.
    expect(touchesPublicPage({ phonePublished: false, previous: 'pending', next: 'approved' })).toBe(true);
    expect(touchesPublicPage({ phonePublished: false, previous: 'approved', next: null })).toBe(true);
  });

  it('tells the moderator what changed for readers', () => {
    expect(moderationMessage({ phonePublished: true, previous: 'pending', next: 'approved' })).toBe(
      'Review approved. It now shows on the phone page.',
    );
    expect(moderationMessage({ phonePublished: false, previous: 'pending', next: 'approved' })).toBe(
      'Review approved. It will show when the phone is published.',
    );
    expect(moderationMessage({ phonePublished: true, previous: 'approved', next: 'rejected' })).toBe(
      'Review rejected and removed from the phone page.',
    );
    expect(moderationMessage({ phonePublished: true, previous: 'pending', next: 'rejected' })).toBe('Review rejected.');
    expect(moderationMessage({ phonePublished: true, previous: 'approved', next: null })).toBe(
      'Review deleted and removed from the phone page.',
    );
    expect(moderationMessage({ phonePublished: true, previous: 'rejected', next: null })).toBe('Review deleted.');
    expect(moderationMessage({ phonePublished: true, previous: 'approved', next: 'approved' })).toBe(
      'The review was already approved.',
    );
    expect(moderationMessage({ phonePublished: true, previous: 'rejected', next: 'pending' })).toBe(
      'Review moved back to pending.',
    );
  });
});

describe('setReaderReviewStatus', () => {
  const stored = (status: string): { status: string; phone: { slug: string; published: boolean } } => ({
    status,
    phone: { slug: 'acme-nova-5', published: true },
  });

  it('only overwrites the status it read, and reports that one as the previous status', async () => {
    mocks.phoneReview.findUnique.mockResolvedValueOnce(stored('pending'));
    mocks.phoneReview.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await setReaderReviewStatus(REVIEW_ID, 'approved')).toEqual({
      reviewId: REVIEW_ID,
      // Rows read without a kind (this fake, or a client generated before the column) are phones (ADR-021).
      kind: 'PHONE',
      phoneSlug: 'acme-nova-5',
      phonePublished: true,
      previous: 'pending',
      next: 'approved',
    });
    expect(mocks.phoneReview.updateMany).toHaveBeenCalledWith({
      where: { id: REVIEW_ID, status: 'pending' },
      data: { status: 'approved' },
    });
  });

  it('reads again after losing a race, so rejecting a review just approved still purges the page', async () => {
    // Read as pending; another moderator approves it before this write, which then matches nothing.
    mocks.phoneReview.findUnique.mockResolvedValueOnce(stored('pending')).mockResolvedValueOnce(stored('approved'));
    mocks.phoneReview.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });
    const change = await setReaderReviewStatus(REVIEW_ID, 'rejected');
    expect(mocks.phoneReview.updateMany).toHaveBeenLastCalledWith({
      where: { id: REVIEW_ID, status: 'approved' },
      data: { status: 'rejected' },
    });
    expect(change).toMatchObject({ previous: 'approved', next: 'rejected' });
    expect(change && touchesPublicPage(change)).toBe(true);
    expect(change && moderationMessage(change)).toBe('Review rejected and removed from the phone page.');
  });

  it('reports the same decision made at the same moment as already made', async () => {
    mocks.phoneReview.findUnique.mockResolvedValueOnce(stored('pending')).mockResolvedValueOnce(stored('approved'));
    mocks.phoneReview.updateMany.mockResolvedValueOnce({ count: 0 });
    const change = await setReaderReviewStatus(REVIEW_ID, 'approved');
    expect(change).toMatchObject({ previous: 'approved', next: 'approved' });
    // The call that did approve it purged the page.
    expect(change && touchesPublicPage(change)).toBe(false);
    expect(mocks.phoneReview.updateMany).toHaveBeenCalledTimes(1);
  });

  it('returns null for a review deleted before or during the change', async () => {
    mocks.phoneReview.findUnique.mockResolvedValueOnce(null);
    expect(await setReaderReviewStatus(REVIEW_ID, 'approved')).toBeNull();
    mocks.phoneReview.findUnique.mockResolvedValueOnce(stored('pending')).mockResolvedValueOnce(null);
    mocks.phoneReview.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await setReaderReviewStatus(REVIEW_ID, 'approved')).toBeNull();
  });

  it('writes nothing when the review already has the status', async () => {
    mocks.phoneReview.findUnique.mockResolvedValueOnce(stored('rejected'));
    expect(await setReaderReviewStatus(REVIEW_ID, 'rejected')).toMatchObject({
      previous: 'rejected',
      next: 'rejected',
    });
    expect(mocks.phoneReview.updateMany).not.toHaveBeenCalled();
  });

  it('gives up with an error when the status keeps changing under it', async () => {
    mocks.phoneReview.findUnique.mockResolvedValue(stored('pending'));
    mocks.phoneReview.updateMany.mockResolvedValue({ count: 0 });
    await expect(setReaderReviewStatus(REVIEW_ID, 'approved')).rejects.toThrow('kept changing');
    expect(mocks.phoneReview.updateMany).toHaveBeenCalledTimes(3);
  });
});

describe('review rate limiters', () => {
  it('allows 3 reviews per client back-to-back, then one every 10 minutes', () => {
    const now = 1_000_000;
    const key = 'review:test-client';
    expect([1, 2, 3].map(() => reviewRateLimiter(key, now).success)).toEqual([true, true, true]);
    const blocked = reviewRateLimiter(key, now);
    expect(blocked.success).toBe(false);
    expect(blocked.retryAfterMs).toBe(600_000);
    expect(waitText(blocked.retryAfterMs)).toBe('Wait 10 minutes');
    expect(reviewRateLimiter('review:another-client', now).success).toBe(true);
    expect(reviewRateLimiter(key, now + 600_000).success).toBe(true);
  });

  it('caps reviews per instance across all clients', () => {
    const now = 2_000_000;
    const key = 'review:test-global';
    for (let i = 0; i < 30; i += 1) expect(reviewGlobalRateLimiter(key, now).success).toBe(true);
    const blocked = reviewGlobalRateLimiter(key, now);
    expect(blocked.success).toBe(false);
    expect(waitText(blocked.retryAfterMs)).toBe('Wait a minute');
  });
});

type Specificity = [ids: number, classes: number, types: number];

const bySpecificity = (a: Specificity, b: Specificity): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** A selector list split on its top-level commas. */
function selectorList(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i] === '(') depth += 1;
    else if (list[i] === ')') depth -= 1;
    else if (list[i] === ',' && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  return [...parts, list.slice(start)].map((part) => part.trim());
}

/**
 * Specificity as in Selectors 4: ids; classes, attributes and pseudo-classes;
 * types and pseudo-elements. :is(), :not() and :has() count as their most
 * specific argument, and :where() as nothing.
 */
function specificity(selector: string): Specificity {
  const total: Specificity = [0, 0, 0];
  const token = /#[\w-]+|\.[\w-]+|\[[^\]]*\]|::[\w-]+|:([\w-]+)(\()?|[a-z][\w-]*/gi;
  for (let match = token.exec(selector); match; match = token.exec(selector)) {
    const [text, pseudo, opens] = match;
    if (opens) {
      let depth = 1;
      let end = token.lastIndex;
      for (; depth > 0 && end < selector.length; end += 1) {
        if (selector[end] === '(') depth += 1;
        else if (selector[end] === ')') depth -= 1;
      }
      const args = selectorList(selector.slice(token.lastIndex, end - 1));
      token.lastIndex = end;
      if (pseudo === 'where') continue;
      if (pseudo === 'is' || pseudo === 'not' || pseudo === 'has') {
        const scores = args.map((arg) => specificity(arg.replace(/^[>+~]/, '')));
        const [ids, classes, types] = scores.sort(bySpecificity).at(-1) ?? [0, 0, 0];
        total[0] += ids;
        total[1] += classes;
        total[2] += types;
      } else {
        total[1] += 1;
      }
    } else if (text.startsWith('#')) {
      total[0] += 1;
    } else if (text.startsWith('::') || /^[a-z]/i.test(text)) {
      total[2] += 1;
    } else {
      total[1] += 1;
    }
  }
  return total;
}

/** The @-rules around a rule, innermost first: "media (hover: hover)", "layer components". */
function atRulesAround(rule: Rule): string[] {
  const out: string[] = [];
  for (
    let node = rule.parent as AtRule | undefined;
    node?.type === 'atrule';
    node = node.parent as AtRule | undefined
  ) {
    out.push(`${node.name} ${node.params}`);
  }
  return out;
}

describe('star picker cascade', () => {
  it('scores selectors as browsers do', () => {
    expect(specificity('#a .b c')).toEqual([1, 1, 1]);
    expect(specificity(':where(#a .b) c')).toEqual([0, 0, 1]);
    expect(specificity(':is(#a, .b) c')).toEqual([1, 0, 1]);
    expect(specificity('a::before')).toEqual([0, 0, 2]);
    expect(specificity('li:nth-child(2n + 1) .x')).toEqual([0, 2, 1]);
    expect(specificity('.a:has(~ .b input:checked)')).toEqual([0, 3, 1]);
  });

  it('lets the pointer preview clear the chosen stars, and refill the ones up to the pointer', () => {
    const css = readFileSync(
      fileURLToPath(new URL('../../src/components/phones/reviews/reviews.css', import.meta.url)),
      'utf8',
    );
    const rules: { selectors: string[]; fill: string; around: string[] }[] = [];
    postcss.parse(css).walkRules((rule) => {
      let fill = '';
      rule.walkDecls('fill', (decl) => {
        fill = decl.value;
      });
      if (fill) rules.push({ selectors: rule.selectors, fill, around: atRulesAround(rule) });
    });
    // All in one layer, so specificity alone decides between them.
    for (const rule of rules) expect(rule.around).toContain('layer components');

    const preview = rules.filter((rule) => rule.around.includes('media (hover: hover)'));
    const reset = preview.filter((rule) => rule.fill === 'transparent').flatMap((rule) => rule.selectors);
    const hovered = preview.filter((rule) => rule.fill !== 'transparent').flatMap((rule) => rule.selectors);
    // The chosen stars, in normal and in forced colours.
    const chosen = rules
      .filter((rule) => rule.selectors.some((selector) => selector.includes('input:checked')))
      .flatMap((rule) => rule.selectors);
    expect([reset.length, hovered.length, chosen.length]).toEqual([1, 2, 4]);

    // Was (0,4,0), which lost to the (0,4,1) of the stars before the chosen one: they stayed filled.
    for (const selector of chosen)
      expect(bySpecificity(specificity(reset[0]), specificity(selector))).toBeGreaterThan(0);
    for (const selector of hovered)
      expect(bySpecificity(specificity(selector), specificity(reset[0]))).toBeGreaterThan(0);
  });
});
