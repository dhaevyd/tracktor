<script lang="ts" generics="TData extends RowData, TValue">
  import {
    type ColumnDef,
    type ColumnVisibilityState,
    type PaginationState,
    type RowData,
    type RowSelectionState,
    type SortingState
  } from '@tanstack/table-core';
  import { applyUpdater, getColumnDisplayName, getVisiblePageItems } from '$helper/table.helper';
  import {
    appTableFeatures,
    createSvelteTable,
    FlexRender,
    type AppTableFeatures
  } from '$ui/data-table/index.js';
  import * as Table from '$ui/table/index.js';
  import LabelWithIcon from '$appui/LabelWithIcon.svelte';
  import CircleSlash2 from '@lucide/svelte/icons/circle-slash-2';
  import Columns3 from '@lucide/svelte/icons/columns-3';
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Search from '@lucide/svelte/icons/search';
  import Button from '$ui/button/button.svelte';
  import * as DropdownMenu from '$ui/dropdown-menu';
  import * as Select from '$ui/select';
  import Input from '$appui/input.svelte';
  import * as m from '$lib/paraglide/messages';

  const PAGE_SIZE_OPTIONS = [5, 10, 15, 25, 50, 100];

  type DataTableProps<TData extends RowData, TValue = unknown> = {
    columns: ColumnDef<AppTableFeatures, TData, TValue>[];
    data: TData[];
    /** Everything about a row that a search should find, as it is written on screen. */
    searchText: (row: TData) => string;
  };
  let pageSize = $state('10');
  let { columns, data, searchText }: DataTableProps<TData, TValue> = $props();
  let search = $state('');
  const words = $derived(search.toLowerCase().split(/\s+/).filter(Boolean));
  const found = $derived(
    words.length === 0
      ? data
      : data.filter((row) => {
          const text = searchText(row).toLowerCase();
          return words.every((word) => text.includes(word));
        })
  );
  // Back to the first page when the page size changes.
  let pagination = $derived<PaginationState>({
    pageIndex: 0,
    pageSize: Number(pageSize)
  });
  let sorting = $state<SortingState>([]);
  let rowSelection = $state<RowSelectionState>({});
  let columnVisibility = $state<ColumnVisibilityState>({});

  const table = createSvelteTable({
    features: appTableFeatures,
    get data() {
      return found;
    },
    get columns() {
      return columns as ColumnDef<AppTableFeatures, TData, unknown>[];
    },
    state: {
      get pagination() {
        return pagination;
      },
      get sorting() {
        return sorting;
      },
      get columnVisibility() {
        return columnVisibility;
      },
      get rowSelection() {
        return rowSelection;
      }
    },
    onPaginationChange: (updater) => (pagination = applyUpdater(updater, pagination)),
    onSortingChange: (updater) => (sorting = applyUpdater(updater, sorting)),
    onColumnVisibilityChange: (updater) =>
      (columnVisibility = applyUpdater(updater, columnVisibility)),
    onRowSelectionChange: (updater) => (rowSelection = applyUpdater(updater, rowSelection))
  });

  const currentPage = $derived(pagination.pageIndex);
  const visiblePages = $derived(getVisiblePageItems(table.getPageCount(), currentPage));
</script>

<div id="app-table-container">
  {#if !data || data.length === 0}
    <div class="flex h-24 flex-col items-center justify-center">
      <LabelWithIcon icon={CircleSlash2} iconClass="h-4 w-4" label={m.common_no_data_available()} />
    </div>
  {:else}
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap sm:gap-3">
      <div class="min-w-0 flex-1 sm:max-w-sm">
        <Input
          placeholder={m.common_search()}
          aria-label={m.common_search()}
          type="search"
          bind:value={search}
          oninput={() => (pagination = { ...pagination, pageIndex: 0 })}
          icon={Search}
          class="bg-background/80 border-border/70 h-9 w-full rounded-xl shadow-xs"
        />
      </div>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <Button variant="outline" size="sm" class="rounded-xl shadow-xs" {...props}>
              <Columns3 />
              <span class="inline">{m.common_columns()}</span>
              <ChevronDownIcon />
            </Button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="center">
          {#each table
            .getAllColumns()
            .filter((col: any) => typeof col.accessorFn !== 'undefined' && col.getCanHide()) as column (column.id)}
            <DropdownMenu.CheckboxItem
              class="capitalize"
              checked={column.getIsVisible()}
              onCheckedChange={(value) => column.toggleVisibility(!!value)}
            >
              {getColumnDisplayName(column)}
            </DropdownMenu.CheckboxItem>
          {/each}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
    <div class="border-border/70 bg-card/80 overflow-hidden rounded-xl border text-sm shadow-xs">
      <Table.Root>
        <Table.Header class="bg-muted/50">
          {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
            <Table.Row class="border-border/60 hover:bg-transparent">
              {#each headerGroup.headers as header (header.id)}
                <Table.Head
                  colspan={header.colSpan}
                  class="text-muted-foreground text-xs font-semibold tracking-wider uppercase"
                >
                  {#if !header.isPlaceholder}
                    <FlexRender
                      content={header.column.columnDef.header}
                      context={header.getContext()}
                    />
                  {/if}
                </Table.Head>
              {/each}
            </Table.Row>
          {/each}
        </Table.Header>
        <Table.Body class="bg-background/40 divide-border/40 divide-y">
          {#each table.getRowModel().rows as row (row.id)}
            <Table.Row
              data-state={row.getIsSelected() && 'selected'}
              class="hover:bg-muted/40 transition-colors"
            >
              {#each row.getVisibleCells() as cell (cell.id)}
                <Table.Cell>
                  <FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
                </Table.Cell>
              {/each}
            </Table.Row>
          {:else}
            <Table.Row class="f">
              <Table.Cell colspan={columns.length} class="h-24">
                <LabelWithIcon
                  icon={CircleSlash2}
                  iconClass="h-4 w-4"
                  style="justify-center"
                  label={m.common_no_match_found()}
                />
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3 pt-4">
      <div class="flex flex-row items-center space-x-1.5">
        <Button
          variant="outline"
          size="icon-sm"
          onclick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          class="cursor-pointer rounded-lg"
          aria-label={m.common_previous_page()}
        >
          <ArrowLeft />
        </Button>
        {#each visiblePages as pageItem, idx (typeof pageItem === 'number' ? pageItem : `${pageItem}-${idx}`)}
          {#if typeof pageItem === 'number'}
            <Button
              variant={currentPage === pageItem ? 'default' : 'outline'}
              size="icon-sm"
              class="mono hidden cursor-pointer rounded-lg text-xs lg:inline-flex"
              aria-label={m.common_page({ page: pageItem + 1 })}
              aria-current={currentPage === pageItem ? 'page' : undefined}
              onclick={() => table.setPageIndex(pageItem)}
            >
              {pageItem + 1}
            </Button>
          {:else}
            <span class="text-muted-foreground hidden px-2 lg:inline-block">...</span>
          {/if}
        {/each}
        <span class="text-muted-foreground px-1 text-xs tabular-nums lg:hidden">
          {m.common_page_of({ page: currentPage + 1, pages: Math.max(1, table.getPageCount()) })}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          onclick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          class="cursor-pointer rounded-lg"
          aria-label={m.common_next_page()}
        >
          <ArrowRight />
        </Button>
      </div>
      <div class="text-muted-foreground flex flex-row items-center gap-3 text-xs font-medium">
        {m.common_rows_per_page()}
        <Select.Root type="single" bind:value={pageSize}>
          <Select.Trigger size="sm" class="mono rounded-lg">{pageSize}</Select.Trigger>
          <Select.Content>
            {#each PAGE_SIZE_OPTIONS as rowsPerPage, index (rowsPerPage)}
              <Select.Item value={rowsPerPage.toString()} id={index.toString()} class="mono">
                {rowsPerPage}
              </Select.Item>
            {/each}
          </Select.Content>
        </Select.Root>
      </div>
    </div>
  {/if}
</div>
