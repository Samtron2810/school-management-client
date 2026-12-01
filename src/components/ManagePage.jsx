import { FaPlus } from "react-icons/fa";

import PageHeader from "./common/PageHeader";
import SearchInput from "./common/SearchInput";
import EmptyState from "./common/EmptyState";
import ErrorState from "./common/ErrorState";
import Loader from "./common/Loader";
import DataTable from "./tables/DataTable";
import ActionButton from "./buttons/ActionButton";
import PickToLoadBar from "./common/PickToLoadBar";
import PickPrompt from "./common/PickPrompt";

// Shared list-page pattern for API-backed resources:
//   PageHeader (+Add action) → SearchInput → Loader/ErrorState/EmptyState/DataTable
export default function ManagePage({
  title,
  subtitle,
  actionLabel,
  onAdd,
  // Extra header buttons shown before the main action.
  headerActions = null,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  columns,
  rows,
  loading,
  error,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  searchable = true,
  pageSize = 10,
  toolbar = null,
  hideHeader = false,
  // Pick-to-load mode: { list, name, groupLabel, options, searchPlaceholder,
  // idleTitle, idleHint }. Replaces the search box with the dropdown+search
  // bar and shows a prompt (no request) until something is picked.
  pick = null,
}) {
  return (
    <div>
      {!hideHeader && (
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            headerActions || (actionLabel && onAdd) ? (
              <div className="flex flex-wrap items-center gap-2">
                {headerActions}
                {actionLabel && onAdd && (
                  <ActionButton label={actionLabel} icon={FaPlus} onClick={onAdd} />
                )}
              </div>
            ) : null
          }
        />
      )}

      {pick && (
        <PickToLoadBar
          name={pick.name}
          groupLabel={pick.groupLabel}
          options={pick.options}
          list={pick.list}
          searchPlaceholder={pick.searchPlaceholder}
        />
      )}

      <div className="mb-4 flex flex-col sm:flex-row gap-3 sm:items-center">
        {searchable && !pick && (
          <div className="flex-1">
            <SearchInput
              value={searchValue}
              onChange={onSearchChange}
              placeholder={searchPlaceholder}
            />
          </div>
        )}
        {toolbar}
      </div>

      {pick?.list.idle ? (
        <PickPrompt
          title={pick.idleTitle}
          hint={pick.idleHint}
          tooShort={pick.list.tooShort}
        />
      ) : loading ? (
        <Loader text={`Loading ${title?.toLowerCase() || "data"}...`} />
      ) : error ? (
        <ErrorState onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          {...(actionLabel && onAdd
            ? { actionLabel, onAction: onAdd }
            : {})}
        />
      ) : (
        <DataTable columns={columns} data={rows} pageSize={pageSize} />
      )}
    </div>
  );
}
