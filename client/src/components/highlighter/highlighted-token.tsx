import type * as React from 'react';
import type { ThemedToken } from 'shiki/core';

type HighlightedTokenProps = { token: ThemedToken };

export const HighlightedToken = ({ token }: HighlightedTokenProps) => {
  return (
    <span
      style={token.htmlStyle as React.CSSProperties}
      className="text-(--shiki-light) dark:text-(--shiki-dark)"
    >
      {token.content}
    </span>
  );
};
