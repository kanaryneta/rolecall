// localStorage belongs to the browser, not to the person: everyone who signs in
// on it reads the same keys. Anything personal (the assistant's conversation,
// which notifications were seen) is kept under a key with the user's id.
// Settings of the device itself (text size, cards or list) stay shared.
export const userKey = (name: string, userId: string) => `${name}:${userId}`;
