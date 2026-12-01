'use client';

import React, { useState } from 'react';
import { LocationPicker } from './LocationPicker';

/**
 * "Set location" shortcut for places that need a home location. Opens the same city picker as
 * the header; saving refreshes the page, which then no longer shows this button.
 */
export function SetLocationButton() {
  // The picker (and its router hook) is only mounted once the viewer asks for it.
  const [picking, setPicking] = useState(false);
  if (picking) return <LocationPicker variant="inline" />;
  return (
    <button
      type="button"
      onClick={() => setPicking(true)}
      className="self-start rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
    >
      Set location
    </button>
  );
}
