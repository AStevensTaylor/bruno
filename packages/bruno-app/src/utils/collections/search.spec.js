import {
  parseSearchQuery,
  doesItemMatchTags,
  doesRequestMatchSearchText,
  doesFolderHaveItemsMatchSearchText,
  doesCollectionHaveItemsMatchingSearchText
} from './search';

const request = (name, tags = [], extra = {}) => ({
  uid: name,
  type: 'http-request',
  name,
  tags,
  request: { method: 'GET', url: `https://example.com/${name}` },
  ...extra
});

describe('parseSearchQuery', () => {
  it('returns the query untouched when it holds no tag tokens', () => {
    expect(parseSearchQuery('get users')).toEqual({ searchText: 'get users', tags: [] });
  });

  it('defaults to an empty result', () => {
    expect(parseSearchQuery()).toEqual({ searchText: '', tags: [] });
  });

  it('extracts a tag and strips it from the search text', () => {
    expect(parseSearchQuery('tag:smoke')).toEqual({ searchText: '', tags: ['smoke'] });
  });

  it('extracts multiple tags mixed with search text', () => {
    expect(parseSearchQuery('tag:smoke users tag:auth')).toEqual({
      searchText: 'users',
      tags: ['smoke', 'auth']
    });
  });

  it('lowercases tags and matches the prefix case-insensitively', () => {
    expect(parseSearchQuery('TAG:Smoke')).toEqual({ searchText: '', tags: ['smoke'] });
  });

  it('collapses the whitespace left behind by a removed tag token', () => {
    expect(parseSearchQuery('get tag:smoke users')).toEqual({
      searchText: 'get users',
      tags: ['smoke']
    });
  });

  it('leaves a bare "tag:" as search text since it names no tag', () => {
    expect(parseSearchQuery('tag:')).toEqual({ searchText: 'tag:', tags: [] });
  });

  it('only treats "tag:" as a filter at a word boundary', () => {
    expect(parseSearchQuery('mytag:smoke')).toEqual({ searchText: 'mytag:smoke', tags: [] });
  });
});

describe('doesItemMatchTags', () => {
  it('matches everything when no tags are required', () => {
    expect(doesItemMatchTags(request('one'), [])).toBe(true);
    expect(doesItemMatchTags(request('one'))).toBe(true);
  });

  it('matches an item carrying the tag', () => {
    expect(doesItemMatchTags(request('one', ['smoke']), ['smoke'])).toBe(true);
  });

  it('rejects an item missing the tag', () => {
    expect(doesItemMatchTags(request('one', ['auth']), ['smoke'])).toBe(false);
  });

  it('rejects an item with no tags at all', () => {
    expect(doesItemMatchTags({ uid: 'one', name: 'one' }, ['smoke'])).toBe(false);
  });

  it('rejects an item whose tags were persisted as null', () => {
    expect(doesItemMatchTags(request('one', null), ['smoke'])).toBe(false);
  });

  it('requires every tag when several are given', () => {
    expect(doesItemMatchTags(request('one', ['smoke', 'auth']), ['smoke', 'auth'])).toBe(true);
    expect(doesItemMatchTags(request('one', ['smoke']), ['smoke', 'auth'])).toBe(false);
  });

  it('compares tags case-insensitively', () => {
    expect(doesItemMatchTags(request('one', ['Smoke']), ['smoke'])).toBe(true);
  });

  it('reads tags from the draft when the request has unsaved changes', () => {
    const item = request('one', ['smoke'], { draft: { tags: ['auth'] } });

    expect(doesItemMatchTags(item, ['auth'])).toBe(true);
    expect(doesItemMatchTags(item, ['smoke'])).toBe(false);
  });
});

describe('doesRequestMatchSearchText', () => {
  it('matches on name substring, case-insensitively', () => {
    expect(doesRequestMatchSearchText(request('Get Users'), 'users')).toBe(true);
    expect(doesRequestMatchSearchText(request('Get Users'), 'orders')).toBe(false);
  });

  it('returns false rather than undefined for a nameless request', () => {
    expect(doesRequestMatchSearchText({ uid: 'one' }, 'users')).toBe(false);
  });

  it('matches every request when only a tag is given', () => {
    expect(doesRequestMatchSearchText(request('Get Users', ['smoke']), '', ['smoke'])).toBe(true);
    expect(doesRequestMatchSearchText(request('Get Users', ['auth']), '', ['smoke'])).toBe(false);
  });

  it('requires the name and the tag to both match', () => {
    const item = request('Get Users', ['smoke']);

    expect(doesRequestMatchSearchText(item, 'users', ['smoke'])).toBe(true);
    expect(doesRequestMatchSearchText(item, 'orders', ['smoke'])).toBe(false);
    expect(doesRequestMatchSearchText(item, 'users', ['auth'])).toBe(false);
  });
});

describe('doesFolderHaveItemsMatchSearchText', () => {
  const folder = {
    uid: 'folder',
    type: 'folder',
    name: 'Users',
    items: [request('Get Users', ['smoke']), request('Delete User', ['destructive'])]
  };

  it('matches when a nested request carries the tag', () => {
    expect(doesFolderHaveItemsMatchSearchText(folder, '', ['smoke'])).toBeTruthy();
    expect(doesFolderHaveItemsMatchSearchText(folder, '', ['missing'])).toBeFalsy();
  });

  it('requires one request to satisfy both the text and the tag', () => {
    expect(doesFolderHaveItemsMatchSearchText(folder, 'get', ['smoke'])).toBeTruthy();
    expect(doesFolderHaveItemsMatchSearchText(folder, 'delete', ['smoke'])).toBeFalsy();
  });

  it('ignores transient requests', () => {
    const withTransient = {
      ...folder,
      items: [request('Draft Request', ['smoke'], { isTransient: true })]
    };

    expect(doesFolderHaveItemsMatchSearchText(withTransient, '', ['smoke'])).toBeFalsy();
  });
});

describe('doesCollectionHaveItemsMatchingSearchText', () => {
  const collection = {
    uid: 'collection',
    name: 'API',
    items: [
      {
        uid: 'folder',
        type: 'folder',
        name: 'Users',
        items: [request('Get Users', ['smoke'])]
      },
      request('Health Check', ['monitoring'])
    ]
  };

  it('finds a tagged request nested in a folder', () => {
    expect(doesCollectionHaveItemsMatchingSearchText(collection, '', ['smoke'])).toBeTruthy();
  });

  it('finds a tagged request at the collection root', () => {
    expect(doesCollectionHaveItemsMatchingSearchText(collection, '', ['monitoring'])).toBeTruthy();
  });

  it('does not match when no request carries the tag', () => {
    expect(doesCollectionHaveItemsMatchingSearchText(collection, '', ['nope'])).toBeFalsy();
  });

  it('still matches on text alone', () => {
    expect(doesCollectionHaveItemsMatchingSearchText(collection, 'health')).toBeTruthy();
    expect(doesCollectionHaveItemsMatchingSearchText(collection, 'orders')).toBeFalsy();
  });
});
