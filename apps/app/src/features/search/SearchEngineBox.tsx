import { toast } from "sonner";
import { useRef, useState, type KeyboardEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { SearchInput } from "../../components/SearchInput";
import { useTranslation } from "react-i18next";
import { platform } from "@platform";
import type { SearchEngine, UrlSearchEngine } from "./schema";
import { useSearchEngineSettings } from "./use-search-engine-settings";
import { useBookmarkNavigationStore } from "../launcher/bookmark-navigation-store";
import { useBookmarksStore } from "../../bookmarks/store";
import {
  SearchEngineEditorDialog,
  DeleteSearchEngineDialog,
} from "./SearchEngineDialog";
import { SearchEngineSelector } from "./SearchEngineSelector";
import {
  SEARCH_SUGGESTIONS_ID,
  getSearchSuggestionId,
  SearchSuggestion,
} from "./SearchSuggestion";
import {
  submitSearch,
  createCustomEngineId,
  InvalidSearchEngineUrlError,
} from "./search-engine-utils";
import {
  findSearchSuggestions,
  getSearchSuggestionKey,
  type SearchSuggestion as SearchSuggestionItem,
} from "./search-suggestion-utils";

export function SearchEngineBox() {
  const { t } = useTranslation();
  const bookmarks = useBookmarksStore((state) => state.bookmarks);
  const recordBookmarkClick = useBookmarksStore(
    (state) => state.recordBookmarkClick,
  );
  const revealBookmark = useBookmarkNavigationStore(
    (state) => state.revealBookmark,
  );
  const [searchBoxAnchor, setSearchBoxAnchor] = useState<HTMLDivElement | null>(
    null,
  );
  const {
    engines: searchEngines,
    selectedEngine,
    isLoaded: isSettingsLoaded,
    isSaving,
    select,
    save,
    add,
    remove,
  } = useSearchEngineSettings();
  const [temporaryEngineId, setTemporaryEngineId] = useState<string | null>(
    null,
  );
  const [isEngineSelectorOpen, setEngineSelectorOpen] = useState(false);
  const [dismissedSuggestionQuery, setDismissedSuggestionQuery] = useState<
    string | null
  >(null);
  const [retainedSuggestionQuery, setRetainedSuggestionQuery] = useState<
    string | null
  >(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState<
    number | null
  >(null);
  const [editor, setEditor] = useState<{
    engine?: UrlSearchEngine;
    id: string;
  } | null>(null);
  const [enginePendingDeletion, setEnginePendingDeletion] =
    useState<UrlSearchEngine | null>(null);

  const temporaryEngine = temporaryEngineId
    ? (searchEngines.find((engine) => engine.id === temporaryEngineId) ?? null)
    : null;
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasLineBreak = query.includes("\n");

  const effectiveEngine = temporaryEngine ?? selectedEngine;
  const searchLabel =
    effectiveEngine.kind === "browser"
      ? t("search.browserDefault")
      : t("search.useEngine", { name: effectiveEngine.name });
  const suggestionQuery = retainedSuggestionQuery ?? query;
  const visibleSuggestions =
    hasLineBreak || dismissedSuggestionQuery === suggestionQuery
      ? []
      : findSearchSuggestions({
          engines: searchEngines,
          bookmarks,
          input: suggestionQuery,
          selectedEngineId: selectedEngine.id,
          temporaryEngineId,
        });
  const activeSuggestion =
    activeSuggestionIndex === null
      ? null
      : (visibleSuggestions[
          Math.min(activeSuggestionIndex, visibleSuggestions.length - 1)
        ] ?? null);
  const isSuggestionOpen = visibleSuggestions.length > 0;

  function selectSearchEngine(engineId: string) {
    void select(engineId);
    setTemporaryEngineId(null);
    setEngineSelectorOpen(false);
  }

  function acceptEngineSuggestion(
    engine: SearchEngine,
    retainSuggestions = false,
  ) {
    if (!retainSuggestions) setActiveSuggestionIndex(null);
    setTemporaryEngineId(engine.id);
    setRetainedSuggestionQuery(retainSuggestions ? suggestionQuery : null);
    setQuery("");
    setDismissedSuggestionQuery(null);
    inputRef.current?.focus();
  }

  function openBookmarkSuggestion(suggestion: SearchSuggestionItem) {
    if (suggestion.type !== "bookmark") return;
    recordBookmarkClick(suggestion.bookmark.id);
    window.open(suggestion.bookmark.url, "_parent", "noreferrer");
  }

  function locateBookmarkSuggestion(bookmarkId: string) {
    revealBookmark(bookmarkId);
    setActiveSuggestionIndex(null);
    setDismissedSuggestionQuery(suggestionQuery);
    setRetainedSuggestionQuery(null);
  }

  function acceptSuggestion(
    suggestion: SearchSuggestionItem,
    retainSuggestions = false,
  ) {
    if (suggestion.type === "engine") {
      acceptEngineSuggestion(suggestion.engine, retainSuggestions);
      return;
    }

    openBookmarkSuggestion(suggestion);
  }

  function selectAdjacentSuggestion(direction: 1 | -1) {
    const nextSuggestionIndex =
      activeSuggestionIndex === null
        ? direction === 1
          ? 0
          : visibleSuggestions.length - 1
        : (activeSuggestionIndex + direction + visibleSuggestions.length) %
          visibleSuggestions.length;
    const nextSuggestion = visibleSuggestions[nextSuggestionIndex];
    setActiveSuggestionIndex(nextSuggestionIndex);
    if (nextSuggestion.type === "engine") {
      acceptEngineSuggestion(nextSuggestion.engine, true);
    } else {
      // A bookmark selection should not keep showing the previously selected
      // temporary engine in the search box.
      setTemporaryEngineId(null);
    }
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Tab" && visibleSuggestions.length > 0) {
      event.preventDefault();
      // Match focus navigation: Tab moves forward, while Shift+Tab moves backward.
      selectAdjacentSuggestion(event.shiftKey ? -1 : 1);
      return;
    }

    if (event.key === "Escape" && visibleSuggestions.length > 0) {
      event.preventDefault();
      setActiveSuggestionIndex(null);
      setDismissedSuggestionQuery(suggestionQuery);
      setRetainedSuggestionQuery(null);
      return;
    }

    if (event.key === "Escape" && temporaryEngine) {
      event.preventDefault();
      setTemporaryEngineId(null);
      return;
    }

    if (event.key === "Backspace" && temporaryEngine && query === "") {
      event.preventDefault();
      setTemporaryEngineId(null);
    }
  }

  function handleSearchSubmit() {
    if (!isSettingsLoaded) return;
    if (activeSuggestion?.type === "bookmark") {
      openBookmarkSuggestion(activeSuggestion);
      return;
    }

    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;

    const search = submitSearch(effectiveEngine, trimmedQuery, platform.search);
    void search.catch((error: unknown) => {
      console.error("Failed to search", error);
      toast.error(
        t(
          error instanceof InvalidSearchEngineUrlError
            ? "search.invalidUrl"
            : "search.failed",
        ),
      );
    });
  }

  return (
    <>
      <Popover.Root
        open={visibleSuggestions.length > 0}
        onOpenChange={(isOpen) => {
          if (!isOpen && visibleSuggestions.length > 0) {
            setActiveSuggestionIndex(null);
            setDismissedSuggestionQuery(suggestionQuery);
            setRetainedSuggestionQuery(null);
          }
        }}
        modal={false}
      >
        <div
          className="relative mx-auto h-12 w-full max-w-[526px] sm:h-[52px]"
          role="search"
        >
          <div className="absolute inset-x-0 top-0">
            <SearchInput
              anchorRef={setSearchBoxAnchor}
              inputRef={inputRef}
              value={query}
              label={searchLabel}
              placeholder={searchLabel}
              disabled={!isSettingsLoaded || isSaving}
              suggestionsOpen={isSuggestionOpen}
              onValueChange={(value) => {
                setQuery(value);
                setActiveSuggestionIndex(null);
                setRetainedSuggestionQuery(null);
                setDismissedSuggestionQuery(null);
              }}
              onKeyDown={handleInputKeyDown}
              onSubmit={handleSearchSubmit}
              aria-autocomplete="list"
              aria-controls={
                isSuggestionOpen ? SEARCH_SUGGESTIONS_ID : undefined
              }
              aria-activedescendant={
                activeSuggestion
                  ? getSearchSuggestionId(activeSuggestion)
                  : undefined
              }
              renderLeading={(isMultiline) => (
                <SearchEngineSelector
                  anchorElement={searchBoxAnchor}
                  engines={searchEngines}
                  selectedEngine={selectedEngine}
                  temporaryEngine={temporaryEngine}
                  showEngineName={isMultiline}
                  isOpen={isEngineSelectorOpen}
                  disabled={!isSettingsLoaded || isSaving}
                  onOpenChange={setEngineSelectorOpen}
                  onSelect={selectSearchEngine}
                  onClearTemporary={() => setTemporaryEngineId(null)}
                  onAdd={() => setEditor({ id: createCustomEngineId() })}
                  onEdit={(engine) => setEditor({ engine, id: engine.id })}
                  onRequestDelete={setEnginePendingDeletion}
                />
              )}
            />
          </div>

          {visibleSuggestions.length > 0 ? (
            <SearchSuggestion
              anchorElement={searchBoxAnchor}
              suggestions={visibleSuggestions}
              activeSuggestionKey={
                activeSuggestion
                  ? getSearchSuggestionKey(activeSuggestion)
                  : null
              }
              onAccept={acceptSuggestion}
              onLocateBookmark={locateBookmarkSuggestion}
              onRecordBookmark={recordBookmarkClick}
            />
          ) : null}
        </div>
      </Popover.Root>

      {editor && (
        <SearchEngineEditorDialog
          engine={editor.engine}
          onClose={() => setEditor(null)}
          onSave={async (draft) => {
            const success = editor.engine
              ? await save(draft, editor.id)
              : await add(draft, editor.id);
            if (success) setTemporaryEngineId(null);
            return success;
          }}
        />
      )}
      {enginePendingDeletion && (
        <DeleteSearchEngineDialog
          engine={enginePendingDeletion}
          onClose={() => setEnginePendingDeletion(null)}
          onDelete={async () => {
            const success = await remove(enginePendingDeletion);
            if (temporaryEngineId === enginePendingDeletion.id)
              setTemporaryEngineId(null);
            return success;
          }}
        />
      )}
    </>
  );
}
