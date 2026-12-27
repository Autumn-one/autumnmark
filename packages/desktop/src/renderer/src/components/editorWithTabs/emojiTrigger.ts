export interface EmojiRequest {
  rect: { left: number; top: number; bottom: number }
  finish: (value?: string) => void
}

export function emojiTrigger(text: string, end: number) {
  return /(?:^|[^a-z0-9_/:])([/、](?:表情|emoji))$/iu.exec(text.slice(Math.max(0, end - 7), end))?.[1]
}
