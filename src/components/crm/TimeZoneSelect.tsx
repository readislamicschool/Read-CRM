"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Clock, Globe2, Search, X } from "lucide-react";

interface TimeZoneOption {
  value: string;
  label: string;
  offset: string;
  searchText: string;
}

function getUtcOffsetLabel(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offsetPart = parts.find((p) => p.type === "timeZoneName")?.value;
    return offsetPart ?? "UTC";
  } catch {
    return "UTC";
  }
}

function getSupportedTimeZones(): string[] {
  if (
    typeof Intl !== "undefined" &&
    typeof (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
      .supportedValuesOf === "function"
  ) {
    return (
      Intl as unknown as { supportedValuesOf: (key: string) => string[] }
    ).supportedValuesOf("timeZone");
  }
  return ["UTC"];
}

interface TimeZoneSelectProps {
  value: string;
  onChange: (timeZone: string) => void;
  required?: boolean;
  placeholder?: string;
}

const emptySubscribe = () => () => {};

function getClientLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

export function TimeZoneSelect({
  value,
  onChange,
  required = false,
  placeholder = "Select student / parent time zone...",
}: TimeZoneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const localTimeZone = useSyncExternalStore(
    emptySubscribe,
    getClientLocalTimeZone,
    () => ""
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutsideClick);
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [open]);

  const options = useMemo<TimeZoneOption[]>(() => {
    const zones = getSupportedTimeZones();
    return zones.map((tz) => {
      const offset = getUtcOffsetLabel(tz);
      const readable = tz.replaceAll("_", " ").replaceAll("/", " / ");
      return {
        value: tz,
        label: readable,
        offset,
        searchText: `${tz} ${readable} ${offset}`.toLowerCase(),
      };
    });
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.searchText.includes(q));
  }, [options, query]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  function selectZone(tz: string) {
    onChange(tz);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Time Zone {required && "*"}
        </label>
        {localTimeZone && (
          <button
            type="button"
            onClick={() => selectZone(localTimeZone)}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 active:scale-95"
          >
            <Clock className="h-3 w-3" />
            Use Local ({localTimeZone.split("/").pop()?.replaceAll("_", " ")})
          </button>
        )}
      </div>

      {/* Hidden input for native HTML required form validation */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-base transition focus:outline-none sm:text-sm ${
          open
            ? "border-indigo-500 ring-2 ring-indigo-500/20"
            : "border-slate-300 hover:border-slate-400"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Globe2 className="h-4 w-4 shrink-0 text-slate-400" />
          {selectedOption ? (
            <span className="truncate font-medium text-slate-900">
              {selectedOption.label}{" "}
              <span className="text-xs font-normal text-slate-500">
                ({selectedOption.offset})
              </span>
            </span>
          ) : (
            <span className="truncate text-slate-400">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Responsive Dropdown: Bottom Sheet on Mobile, Popover on Desktop */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:absolute sm:inset-auto sm:top-full sm:right-0 sm:left-0 sm:z-40 sm:mt-1.5 sm:block sm:bg-transparent">
          <div className="flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-80 sm:rounded-xl">
            {/* Mobile Sheet Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:hidden">
              <span className="text-sm font-semibold text-slate-900">
                Select Time Zone ({options.length})
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close time zone selector"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="border-b border-slate-100 p-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city, country, or GMT offset..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-9 pl-9 text-base focus:border-indigo-500 focus:bg-white focus:outline-none sm:text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Pinned Local Time Zone Shortcut */}
            {localTimeZone && !query && (
              <button
                type="button"
                onClick={() => selectZone(localTimeZone)}
                className="flex min-h-[48px] w-full items-center justify-between border-b border-slate-100 bg-indigo-50/60 px-4 py-2.5 text-left text-sm font-medium text-indigo-900 hover:bg-indigo-100/70"
              >
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-indigo-600" />
                  <span>
                    Local: {localTimeZone.replaceAll("_", " ").replaceAll("/", " / ")}
                  </span>
                </span>
                <span className="text-xs text-indigo-700">
                  {getUtcOffsetLabel(localTimeZone)}
                </span>
              </button>
            )}

            {/* Complete IANA Time Zone List */}
            <ul
              role="listbox"
              aria-label="Standard IANA Time Zones"
              className="flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-slate-500">
                  No time zones match &ldquo;{query}&rdquo;.
                </li>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => selectZone(opt.value)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm transition ${
                          isSelected
                            ? "bg-indigo-50 font-semibold text-indigo-900"
                            : "text-slate-700 hover:bg-slate-50 active:bg-slate-100"
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                          <span>{opt.offset}</span>
                          {isSelected && (
                            <Check className="h-4 w-4 text-indigo-600" />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
