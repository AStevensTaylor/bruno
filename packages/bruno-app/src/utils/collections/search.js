import { flattenItems, isItemARequest, getPropertyFromDraftOrRequest } from './index';
import filter from 'lodash/filter';
import find from 'lodash/find';

// `tag:<value>` tokens filter by request tag; whatever is left over is matched against names/urls.
export const parseSearchQuery = (query = '') => {
  const tags = [];
  const searchText = query
    .replace(/\btag:(\S+)/gi, (_match, tag) => {
      tags.push(tag.toLowerCase());
      return '';
    })
    .replace(/\s+/g, ' ')
    .trim();

  return { searchText, tags };
};

export const doesItemMatchTags = (item, tags = []) => {
  if (!tags.length) {
    return true;
  }

  // tags is optional on an item and may be persisted as null
  const itemTags = getPropertyFromDraftOrRequest(item, 'tags') || [];
  return tags.every((tag) => itemTags.some((itemTag) => itemTag.toLowerCase() === tag.toLowerCase()));
};

export const doesRequestMatchSearchText = (request, searchText = '', tags = []) => {
  const nameMatches = request?.name?.toLowerCase().includes(searchText.toLowerCase());
  return Boolean(nameMatches) && doesItemMatchTags(request, tags);
};

export const doesFolderHaveItemsMatchSearchText = (item, searchText = '', tags = []) => {
  let flattenedItems = flattenItems(item.items);
  let requestItems = filter(flattenedItems, (item) => isItemARequest(item) && !item.isTransient);

  return find(requestItems, (request) => doesRequestMatchSearchText(request, searchText, tags));
};

export const doesCollectionHaveItemsMatchingSearchText = (collection, searchText = '', tags = []) => {
  let flattenedItems = flattenItems(collection.items);
  let requestItems = filter(flattenedItems, (item) => isItemARequest(item) && !item.isTransient);

  return find(requestItems, (request) => doesRequestMatchSearchText(request, searchText, tags));
};
