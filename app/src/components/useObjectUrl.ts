// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors

import { useEffect, useState } from 'react';

/**
 * A download address for bytes, made and revoked by the same effect, so an
 * effect run twice (React's StrictMode) never leaves a link to a revoked one.
 */
export function useObjectUrl(bytes: Uint8Array | undefined, type: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!bytes) return;
    const made = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
    setUrl(made);
    return () => { URL.revokeObjectURL(made); setUrl(undefined); };
  }, [bytes, type]);
  return url;
}
