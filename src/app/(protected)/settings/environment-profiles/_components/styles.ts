export const primaryButtonClass =
  "inline-flex items-center justify-center gap-1.5 min-h-10 text-sm bg-gaia-greenDeep text-white px-4 py-2 rounded-xl shadow-sm hover:bg-gaia-greenDeep/90 transition-all focus:outline-none focus:ring-2 focus:ring-gaia-greenMint disabled:opacity-50 disabled:cursor-not-allowed";

export const secondaryButtonClass =
  "inline-flex items-center justify-center min-h-10 text-sm px-4 py-2 rounded-xl bg-white border border-gray-100 text-gray-600 hover:bg-gray-50 transition-all focus:outline-none focus:ring-2 focus:ring-gaia-greenMint disabled:opacity-50";

/** Outline button for destructive actions (red text, no gray override). */
export const dangerOutlineButtonClass =
  "inline-flex items-center justify-center min-h-10 text-sm px-4 py-2 rounded-xl bg-white border border-gray-100 text-gaia-alert-critical hover:bg-gray-50 transition-all focus:outline-none focus:ring-2 focus:ring-gaia-greenMint disabled:opacity-50";

export const dangerButtonClass =
  "inline-flex items-center justify-center min-h-10 text-sm px-4 py-2 rounded-xl bg-gaia-alert-critical text-white hover:bg-gaia-alert-critical/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed";

export const inputClass =
  "w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gaia-greenMint focus:border-transparent aria-[invalid=true]:border-gaia-alert-critical disabled:bg-gray-50 disabled:text-gray-400";

export const labelClass = "block text-xs font-medium text-gaia-darkText/70 mb-1";

export const fieldErrorClass = "mt-1 text-xs text-gaia-alert-critical";
