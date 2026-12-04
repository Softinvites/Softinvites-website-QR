import axios from 'axios';
import { useMemo, useState, useEffect, useCallback } from 'react';

import {
  Box,
  Chip,
  Grid,
  Table,
  Paper,
  Alert,
  Stack,
  Button,
  Dialog,
  Checkbox,
  TableRow,
  MenuItem,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  FormGroup,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  TableContainer,
  InputAdornment,
  TablePagination,
  FormControlLabel,
  CircularProgress,
} from '@mui/material';

import { API_BASE } from 'src/utils/apiBase';

import { Iconify } from 'src/components/iconify/iconify';

type Channel = 'email' | 'sms' | 'whatsapp';
type Outcome = 'delivered' | 'failed' | 'pending';

interface ReportRow {
  id: string;
  channel: Channel;
  guestName: string;
  recipient: string;
  message: string;
  status: string;
  outcome: Outcome;
  reason: string;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedAt: string | null;
  note: string;
}

type Stats = Partial<Record<Channel, { total: number; delivered: number; failed: number; pending: number }>>;

interface Props {
  open: boolean;
  onClose: () => void;
  eventId: string;
  eventName?: string;
}

const CHANNELS: { key: Channel; label: string; icon: string; color: string }[] = [
  { key: 'email', label: 'Email', icon: 'material-symbols:mail', color: '#1976d2' },
  { key: 'sms', label: 'SMS', icon: 'material-symbols:sms', color: '#6a1b9a' },
  { key: 'whatsapp', label: 'WhatsApp', icon: 'logos:whatsapp-icon', color: '#128C7E' },
];
const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' };
const OUTCOME_LABEL: Record<Outcome, string> = {
  delivered: 'Delivered',
  failed: 'Failed',
  pending: 'Sent (awaiting report)',
};
const outcomeColor = (o: Outcome) => (o === 'delivered' ? 'success' : o === 'failed' ? 'error' : 'info');
const fmt = (v?: string | null) => (v ? new Date(v).toLocaleString() : '');
const iso = (v?: string | null) => (v ? new Date(v).toISOString() : '');

export default function DeliveryReportDialog({ open, onClose, eventId, eventName }: Props) {
  const [selected, setSelected] = useState<Record<Channel, boolean>>({
    email: true,
    sms: true,
    whatsapp: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [truncated, setTruncated] = useState<Partial<Record<Channel, boolean>>>({});
  const [outcome, setOutcome] = useState<'all' | Outcome>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const channels = useMemo(() => CHANNELS.filter((c) => selected[c.key]).map((c) => c.key), [selected]);

  const load = useCallback(async () => {
    if (!eventId || channels.length === 0) {
      setRows([]);
      setStats({});
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API_BASE}/guest/delivery-report/${eventId}`, {
        params: { channels: channels.join(',') },
        headers: { Authorization: `Bearer ${token}` },
        timeout: 60000,
      });
      setRows(res.data?.rows || []);
      setStats(res.data?.stats || {});
      setTruncated(res.data?.truncated || {});
    } catch (e) {
      console.error('Error fetching delivery report:', e);
      setError('Could not load the delivery report. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [eventId, channels]);

  useEffect(() => {
    if (open) {
      setPage(0);
      load();
    }
  }, [open, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (outcome !== 'all' && r.outcome !== outcome) return false;
      if (!q) return true;
      return [r.guestName, r.recipient, r.message, r.reason, r.status]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [rows, outcome, search]);

  const handleDownload = () => {
    const headers = [
      'Channel',
      'Guest Name',
      'Recipient',
      'Message',
      'Status',
      'Outcome',
      'Reason',
      'Sent At',
      'Delivered At',
      'Read/Opened At',
      'Failed At',
      'Note',
    ];
    const escape = (val: any) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const lines = filtered.map((r) =>
      [
        CHANNEL_LABEL[r.channel],
        r.guestName,
        r.recipient.replace(/^whatsapp:/, ''),
        r.message,
        r.status.replace(/_/g, ' '),
        OUTCOME_LABEL[r.outcome],
        r.reason,
        iso(r.sentAt),
        iso(r.deliveredAt),
        iso(r.readAt),
        iso(r.failedAt),
        r.note,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    const safeName = (eventName || 'event').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 60);
    link.href = url;
    link.download = `${safeName}_delivery_report_${channels.join('_')}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Iconify icon="mdi:chart-box-outline" />
          <span>Delivery Report</span>
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ sm: 'center' }}
          justifyContent="space-between"
          sx={{ mb: 2 }}
        >
          <FormGroup row>
            {CHANNELS.map((c) => (
              <FormControlLabel
                key={c.key}
                control={
                  <Checkbox
                    checked={selected[c.key]}
                    onChange={(e) => {
                      setSelected((prev) => ({ ...prev, [c.key]: e.target.checked }));
                      setPage(0);
                    }}
                  />
                }
                label={
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Iconify icon={c.icon} width={18} />
                    <span>{c.label}</span>
                  </Stack>
                }
              />
            ))}
          </FormGroup>
          <Typography variant="caption" color="text.secondary">
            Delivery reports can arrive minutes or hours after sending. Refresh to update.
          </Typography>
        </Stack>

        {channels.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Tick at least one channel to see its messages.
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {CHANNELS.some((c) => selected[c.key] && truncated[c.key]) && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Showing the latest 5,000 messages for a channel with more than that.
          </Alert>
        )}

        <Grid container spacing={1.5} sx={{ mb: 2 }}>
          {CHANNELS.filter((c) => selected[c.key]).map((c) => {
            const s = stats[c.key] || { total: 0, delivered: 0, failed: 0, pending: 0 };
            return (
              <Grid item xs={12} md={12 / channels.length} key={c.key}>
                <Paper variant="outlined" sx={{ p: 1.5, borderTop: `3px solid ${c.color}` }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Iconify icon={c.icon} width={18} />
                    <Typography variant="subtitle2">{c.label}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {s.total} sent
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={2}>
                    <Box>
                      <Typography variant="h6" color="success.main">
                        {s.delivered}
                      </Typography>
                      <Typography variant="caption">Delivered</Typography>
                    </Box>
                    <Box>
                      <Typography variant="h6" color="info.main">
                        {s.pending}
                      </Typography>
                      <Typography variant="caption">Awaiting</Typography>
                    </Box>
                    <Box>
                      <Typography variant="h6" color="error.main">
                        {s.failed}
                      </Typography>
                      <Typography variant="caption">Failed</Typography>
                    </Box>
                  </Stack>
                </Paper>
              </Grid>
            );
          })}
        </Grid>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
          <TextField
            size="small"
            placeholder="Search name, number, email, message or reason"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            sx={{ flex: 1 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon="eva:search-fill" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="Outcome"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value as any);
              setPage(0);
            }}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="all">All</MenuItem>
            <MenuItem value="delivered">Delivered</MenuItem>
            <MenuItem value="pending">Sent (awaiting report)</MenuItem>
            <MenuItem value="failed">Failed</MenuItem>
          </TextField>
          <Button
            variant="outlined"
            onClick={load}
            disabled={loading || channels.length === 0}
            startIcon={<Iconify icon="eva:refresh-fill" />}
          >
            Refresh
          </Button>
        </Stack>

        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Channel</TableCell>
                <TableCell>Guest</TableCell>
                <TableCell>Recipient</TableCell>
                <TableCell>Message</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Sent</TableCell>
                <TableCell>Reason / note</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <CircularProgress size={22} />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    {channels.length ? 'No messages match.' : '—'}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((r) => (
                  <TableRow key={`${r.channel}-${r.id}`} hover>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Iconify icon={CHANNELS.find((c) => c.key === r.channel)?.icon || ''} width={16} />
                        <span>{CHANNEL_LABEL[r.channel]}</span>
                      </Stack>
                    </TableCell>
                    <TableCell>{r.guestName || '—'}</TableCell>
                    <TableCell sx={{ wordBreak: 'break-all' }}>
                      {r.recipient.replace(/^whatsapp:/, '')}
                    </TableCell>
                    <TableCell>{r.message || '—'}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={r.status.replace(/_/g, ' ')}
                        color={outcomeColor(r.outcome) as any}
                        variant={r.outcome === 'pending' ? 'outlined' : 'filled'}
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmt(r.sentAt)}</TableCell>
                    <TableCell>
                      {r.reason && (
                        <Typography variant="caption" color="error" display="block">
                          {r.reason}
                        </Typography>
                      )}
                      {r.note && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {r.note}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[25, 50, 100]}
        />
      </DialogContent>
      <DialogActions>
        <Button
          variant="contained"
          onClick={handleDownload}
          disabled={loading || filtered.length === 0}
          startIcon={<Iconify icon="material-symbols:download" />}
        >
          Download CSV ({filtered.length})
        </Button>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
