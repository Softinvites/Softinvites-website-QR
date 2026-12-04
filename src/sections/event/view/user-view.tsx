import axios from 'axios';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TableBody from '@mui/material/TableBody';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import TablePagination from '@mui/material/TablePagination';

import { API_BASE } from 'src/utils/apiBase';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';

import EventModal from './EventModal';
import { TableNoData } from '../table-no-data';
import { UserTableRow } from '../user-table-row';
import { UserTableHead } from '../user-table-head';
import { TableEmptyRows } from '../table-empty-rows';
import DeleteConfirmModal from './DeleteConfirmModal';
import { UserTableToolbar } from '../user-table-toolbar';
import { emptyRows, applyFilter, getComparator } from '../utils';

import type { EventStatusFilter } from '../utils';
import type { UserProps } from '../user-table-row'; // Import the new modal

// ----------------------------------------------------------------------

const EVENT_EXPIRATION_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

const getEventStatus = (event: any): UserProps['status'] => {
  const rawDate = String(event?.date || '');
  const yearMatch = rawDate.match(/(\d{4})/);
  const year = yearMatch ? yearMatch[1] : '';
  const firstDate = rawDate.split(/[&\u2013\u2014]/)[0].trim();
  const cleanedDate = `${firstDate.replace(/(\d+)(st|nd|rd|th)/g, '$1')} ${year}`.trim();
  const eventDate = new Date(cleanedDate);
  const hasValidDate = !Number.isNaN(eventDate.getTime());
  const isExpired = hasValidDate
    ? Date.now() > eventDate.getTime() + EVENT_EXPIRATION_GRACE_MS
    : event?.eventStatus === 'expired';

  if (event?.eventStatus === 'expired' || isExpired) {
    return 'Expired';
  }

  if (event?.isActive === false) {
    return 'Inactive';
  }

  return 'Active';
};

export function UserView() {
  const table = useTable();
  const [filterName, setFilterName] = useState('');
  const [filterStatus, setFilterStatus] = useState<EventStatusFilter>('all');
  const [users, setUsers] = useState<UserProps[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null); // ✅ Define error state

  const [open, setOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await axios.delete(`${API_BASE}/events/events/`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });

      localStorage.removeItem('allRowIds');

      toast.success('Events deleted succesfully', {
        position: 'top-right',
        autoClose: 2000,
        onClose: () => window.location.reload(),
      });
      setOpen(false);
    } catch (deleteError) {
      console.error('Delete error:', deleteError);
      toast.error('Failed to delete events');
    } finally {
      setLoading(false);
    }
  };

  const navigate = useNavigate();

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      setError(null); // ✅ Reset error before fetching

      try {
        const token = localStorage.getItem('token');
        //    console.log('Token:', token); // Debugging

        const response = await fetch(`${API_BASE}/events/events`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          const fetchError = new Error(`Failed to fetch data (Status: ${response.status})`);
          console.error('Fetch error:', fetchError);
          throw fetchError;
        }

        const data = await response.json();
        // console.log('Fetched Data:', data); // Debugging log

        // ✅ Check if "events" exists and is an array
        if (!data?.events || !Array.isArray(data.events)) {
          const parseError = new Error('Invalid API response format');
          console.error('Parse error:', parseError);
          setError('Invalid API response format');
          return;
        }

        const formattedData: UserProps[] = data.events.map((event: any) => ({
          id: event._id,
          name: event.name,
          date: event.date,
          time: event.time || '',
          description: event.description,
          location: event.location,
          createdAt: new Date(event.createdAt).toLocaleDateString(),
          status: getEventStatus(event),
          servicePackage: event.servicePackage,
          channelConfig: event.channelConfig,
          messageCycle: event.messageCycle,
          rsvpDeadline: event.rsvpDeadline,
          eventEndDate: event.eventEndDate,
          customMessageSequence: event.customMessageSequence,
          // Needed so the Edit dialog shows (and re-saves) the saved settings.
          emailSenderMode: event.emailSenderMode,
          emailSenderName: event.emailSenderName,
          smsFallbackEnabled: event.smsFallbackEnabled === true,
          smsFallbackDisabled: event.smsFallbackDisabled === true,
        }));

        // console.log('Formatted Data:', formattedData);

        setUsers(formattedData);
      } catch (fetchAllError) {
        console.error('Fetch all error:', fetchAllError);
        setError('Failed to load events');
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();

    const timer = setTimeout(() => {
      localStorage.removeItem('token');
      navigate('/sign-in'); // Redirect to sign-in page
    }, 1800000); // 30 minutes (1,800,000 ms)

    return () => clearTimeout(timer); // Cleanup timeout if component unmounts
  }, [navigate]);

  const statusCounts = useMemo(
    () =>
      users.reduce<Record<EventStatusFilter, number>>(
        (acc, user) => {
          acc.all += 1;
          if (user.status === 'Active') acc.active += 1;
          if (user.status === 'Expired') acc.expired += 1;
          return acc;
        },
        { all: 0, active: 0, expired: 0 }
      ),
    [users]
  );

  const dataFiltered: UserProps[] = applyFilter({
    inputData: users,
    comparator: getComparator(table.order, table.orderBy),
    filterName,
    filterStatus,
  });

  const notFound = !dataFiltered.length && (!!filterName || filterStatus !== 'all');
  const activeStatusLabel =
    filterStatus === 'all'
      ? undefined
      : filterStatus.charAt(0).toUpperCase() + filterStatus.slice(1);

  return (
    <DashboardContent>
      <Box display="flex" alignItems="center" mb={5}>
        <Typography variant="h4" flexGrow={1} padding={1}>
          Events
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button
            variant="contained"
            color="success"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={() => setOpen(true)}
            sx={{
              fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
              padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' }, // Reduced horizontal padding
              letterSpacing: '0.2px', // Reduced letter spacing
              textTransform: 'none', // Keep text as is, without auto-uppercase
              minWidth: { xs: 'auto', sm: 'auto' },

              height: { xs: '52px', sm: '40px', md: '48px' },
            }}
          >
            New Event
          </Button>

          <EventModal open={open} handleClose={() => setOpen(false)} />

          <Button
            variant="contained"
            color="error"
            startIcon={<Iconify icon="mingcute:delete-line" />}
            onClick={() => setDeleteModalOpen(true)} // Open delete confirmation modal
            sx={{
              fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
              padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' }, // Reduced horizontal padding
              letterSpacing: '0.2px', // Reduced letter spacing
              textTransform: 'none', // Keep text as is, without auto-uppercase

              height: { xs: '52px', sm: '40px', md: '48px' },
            }}
          >
            Delete all Events
          </Button>

          {/* Delete Confirmation Modal */}
          <DeleteConfirmModal
            open={deleteModalOpen}
            handleClose={() => setDeleteModalOpen(false)}
            handleConfirm={handleDelete}
          />
        </Stack>
      </Box>

      <Card>
        <UserTableToolbar
          numSelected={table.selected.length}
          filterName={filterName}
          filterStatus={filterStatus}
          statusCounts={statusCounts}
          onFilterName={(event: React.ChangeEvent<HTMLInputElement>) => {
            setFilterName(event.target.value);
            table.onResetPage();
          }}
          onFilterStatus={(value) => {
            setFilterStatus(value);
            table.onResetPage();
          }}
        />

        <Scrollbar>
          <TableContainer sx={{ overflow: 'unset' }}>
            <Table sx={{ minWidth: 800 }}>
              <UserTableHead
                order={table.order}
                orderBy={table.orderBy}
                rowCount={dataFiltered.length}
                numSelected={table.selected.length}
                onSort={table.onSort}
                onSelectAllRows={(checked) =>
                  table.onSelectAllRows(
                    checked,
                    dataFiltered.map((user) => user.id)
                  )
                }
                headLabel={[
                  { id: 'id', label: 'Event-id' },
                  { id: 'name', label: 'Event-Name' },
                  { id: 'location', label: 'Location' },

                  { id: 'date', label: 'Date' },
                  { id: 'createdAt', label: 'CreatedAt' },

                  { id: 'description', label: 'Description' },

                  { id: 'status', label: 'Status' },
                  { id: 'action', label: 'Action' },
                ]}
              />
              <TableBody>
                {loading ? (
                  <Typography sx={{ p: 3 }}>Loading...</Typography>
                ) : error ? (
                  <Typography color="error" sx={{ p: 3 }}>
                    {error}
                  </Typography>
                ) : (
                  dataFiltered
                    .slice(
                      table.page * table.rowsPerPage,
                      table.page * table.rowsPerPage + table.rowsPerPage
                    )
                    .map((row) => (
                      <UserTableRow
                        key={row.id}
                        row={row}
                        selected={table.selected.includes(row.id)}
                        onSelectRow={() => table.onSelectRow(row.id)}
                      />
                    ))
                )}

                <TableEmptyRows
                  height={68}
                  emptyRows={emptyRows(table.page, table.rowsPerPage, dataFiltered.length)}
                />

                {notFound && (
                  <TableNoData searchQuery={filterName} statusFilterLabel={activeStatusLabel} />
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Scrollbar>

        <TablePagination
          component="div"
          page={table.page}
          count={dataFiltered.length}
          rowsPerPage={table.rowsPerPage}
          onPageChange={table.onChangePage}
          rowsPerPageOptions={[5, 10, 25]}
          onRowsPerPageChange={table.onChangeRowsPerPage}
        />
      </Card>
    </DashboardContent>
  );
}

// ----------------------------------------------------------------------

export function useTable() {
  const [page, setPage] = useState(0);
  const [orderBy, setOrderBy] = useState('name');
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [selected, setSelected] = useState<string[]>([]);
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');

  const onSort = useCallback(
    (id: string) => {
      const isAsc = orderBy === id && order === 'asc';
      setOrder(isAsc ? 'desc' : 'asc');
      setOrderBy(id);
    },
    [order, orderBy]
  );

  const onSelectAllRows = useCallback((checked: boolean, newSelecteds: string[]) => {
    setSelected(checked ? newSelecteds : []);
  }, []);

  const onSelectRow = useCallback((inputValue: string) => {
    setSelected((prevSelected) =>
      prevSelected.includes(inputValue)
        ? prevSelected.filter((value) => value !== inputValue)
        : [...prevSelected, inputValue]
    );
  }, []);

  const onResetPage = useCallback(() => setPage(0), []);

  const onChangePage = useCallback((event: unknown, newPage: number) => setPage(newPage), []);

  const onChangeRowsPerPage = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setRowsPerPage(parseInt(event.target.value, 10));
      onResetPage();
    },
    [onResetPage]
  );

  return {
    page,
    order,
    onSort,
    orderBy,
    selected,
    rowsPerPage,
    onSelectRow,
    onResetPage,
    onChangePage,
    onSelectAllRows,
    onChangeRowsPerPage,
  };
}
