import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { API_BASE } from 'src/utils/apiBase';
import { GUEST_IMPORT_TEMPLATE, downloadImportTemplate } from 'src/utils/import-templates';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import TableBody from '@mui/material/TableBody';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import { Grid, alpha } from '@mui/material';
import TablePagination from '@mui/material/TablePagination';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import { useTheme } from '@mui/material/styles';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { DashboardContent } from 'src/layouts/dashboard';
import { Iconify } from 'src/components/iconify/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { TableNoData } from '../table-no-data';
import { UserTableRow } from '../user-table-row';
import { UserTableHead } from '../user-table-head';
import { TableEmptyRows } from '../table-empty-rows';
import { UserTableToolbar } from '../user-table-toolbar';
import { emptyRows, applyFilter, getComparator } from '../utils';
import type { UserProps } from '../user-table-row';
import EventModal from './GuestModal';
import BatchDownloadModal from './BatchDownloadModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import BatchDeleteModal from './BatchDeleteModal';
import EmailStatusDialog from './EmailStatusDialog';
import DeliveryReportDialog from './DeliveryReportDialog';
import WhatsAppStatusDialog from './WhatsAppStatusDialog';
import WhatsAppSendDialog from './WhatsAppSendDialog';
import EmailSendDialog from './EmailSendDialog';
import SmsSendDialog from './SmsSendDialog';
import { AnalyticsWidgetSummary } from '../../overview/analytics-widget-summary';

type EventCatalogRecord = {
  _id: string;
  name: string;
  date: string;
  location: string;
  description?: string;
  isActive?: boolean;
  eventStatus?: 'active' | 'expired';
};

type EventStatusFilter = 'all' | 'active' | 'expired';

const EVENT_EXPIRATION_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

const normalizeEventDateValue = (value?: string) =>
  String(value || '').replace(/(\d+)(st|nd|rd|th)/gi, '$1');

const getEventDateTimestamp = (value?: string) => {
  const parsed = new Date(normalizeEventDateValue(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
};

const getEventStatusLabel = (event?: Partial<EventCatalogRecord> | null) => {
  if (!event) return 'Active';
  if (event.eventStatus === 'expired') return 'Expired';
  const ts = getEventDateTimestamp(event.date);
  if (ts && Date.now() > ts + EVENT_EXPIRATION_GRACE_MS) return 'Expired';
  if (event.isActive === false) return 'Inactive';
  return 'Active';
};

const matchesEventFilter = (event: Partial<EventCatalogRecord>, filter: EventStatusFilter) => {
  if (filter === 'all') return true;
  const status = getEventStatusLabel(event);
  return filter === 'active' ? status === 'Active' : status === 'Expired';
};

const formatEventDate = (value?: string) => {
  if (!value) return 'Date not set';
  const parsed = new Date(normalizeEventDateValue(value));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

type WhatsAppTemplateSample = {
  templateName: string;
  title?: string;
  category?: string;
  description?: string;
  expectedVariableCount?: number;
  buttonUrlVariableIndex?: number;
  sampleParametersArray?: string[];
  supportsMediaHeader?: boolean;
};

export function GuestView() {
  const theme = useTheme();
  const table = useTable();
  const [filterName, setFilterName] = useState('');
  const [users, setUsers] = useState<UserProps[]>([]);
  const [guestLoading, setGuestLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [batchDeleteModalOpen, setBatchDeleteModalOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventCatalogRecord[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventFilter, setEventFilter] = useState<EventStatusFilter>('all');
  const [analytics, setAnalytics] = useState({
    totalGuests: 0,
    checkedInGuests: 0,
    unusedCodes: 0,
    guestStatusBreakdown: {
      checkedIn: 0,
      pending: 0,
    },
    checkInTrend: [],
  });
  const [whatsappStats, setWhatsappStats] = useState({
    total: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    not_on_whatsapp: 0,
  });
  const showOthersColumn = users.some((user) => !!user.others?.trim());

  // ✅ state for eventId and userEmail
  const [eventId, setEventId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [eventName, setEventName] = useState<string>('Event Report');
  const [eventDate, setEventDate] = useState<string>('');
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [whatsappStatusOpen, setWhatsappStatusOpen] = useState(false);
  const [whatsappSendOpen, setWhatsappSendOpen] = useState(false);
  const [emailStatusOpen, setEmailStatusOpen] = useState(false);
  const [deliveryReportOpen, setDeliveryReportOpen] = useState(false);
  const [emailSendOpen, setEmailSendOpen] = useState(false);
  const [smsSendOpen, setSmsSendOpen] = useState(false);
  const [whatsappTemplateSamples, setWhatsappTemplateSamples] = useState<WhatsAppTemplateSample[]>(
    []
  );

  const filteredEvents = useMemo(
    () => events.filter((item) => matchesEventFilter(item, eventFilter)),
    [events, eventFilter]
  );

  const eventFilterCounts = useMemo(
    () =>
      events.reduce(
        (acc, item) => {
          acc.all += 1;
          const s = getEventStatusLabel(item);
          if (s === 'Active') acc.active += 1;
          if (s === 'Expired') acc.expired += 1;
          return acc;
        },
        { all: 0, active: 0, expired: 0 }
      ),
    [events]
  );

  const fetchWhatsAppTemplateSamples = async (currentEventId: string, token: string) => {
    try {
      const response = await axios.get(
        `${API_BASE}/events/events/${currentEventId}/whatsapp/template-samples`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      // Guest page: exclude all rsvp_ templates (RSVP admin only)
      const all = response.data?.templates || [];
      setWhatsappTemplateSamples(
        all.filter((t: any) => !String(t?.templateName || '').toLowerCase().startsWith('rsvp_'))
      );
    } catch (err) {
      console.warn('Could not fetch WhatsApp template samples:', err);
      setWhatsappTemplateSamples([]);
    }
  };

  const handleBatchDelete = async () => {
    if (table.selected.length === 0) {
      toast.error('No guests selected');
      return;
    }

    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Authentication required');
        return;
      }

      await axios.delete(`${API_BASE}/guest/delete-selected`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        data: {
          guestIds: table.selected,
        },
      });

      toast.success(
        `Successfully deleted ${table.selected.length} guest${table.selected.length > 1 ? 's' : ''}`,
        {
          position: 'top-right',
          autoClose: 2000,
          onClose: () => window.location.reload(),
        }
      );

      table.onSelectAllRows(false, []);
    } catch (err: any) {
      console.error('Error deleting selected guests:', err);
      toast.error(err.response?.data?.message || 'Failed to delete selected guests');
    } finally {
      setGuestLoading(false);
      setBatchDeleteModalOpen(false);
    }
  };

  const [forceResend, setForceResend] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const formData = new FormData();
      formData.append('file', file);
      if (eventId) formData.append('eventId', eventId);
      if (userEmail) formData.append('userEmail', userEmail);
      formData.append('forceResend', String(forceResend));

      try {
        const token = localStorage.getItem('token');
        const response = await axios.post(`${API_BASE}/guest/import-guest-csv`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`,
          },
        });

        console.log('Response from backend:', response.data);

        toast.success(response.data.message || 'Import started successfully');
        setForceResend(false);
      } catch (err: any) {
        console.error('Error importing CSV:', err);
        toast.error(err.response?.data?.message || 'CSV import failed');
      }
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleDelete = async () => {
    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');

      if (!token || !eventIdArray) {
        toast.error('Authentication required');
        return;
      }

      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;

      if (!derivedEventId) {
        toast.error('No event ID found');
        return;
      }

      await axios.delete(`${API_BASE}/guest/event-guest/${derivedEventId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      toast.success('All guests deleted successfully', {
        position: 'top-right',
        autoClose: 2000,
        onClose: () => window.location.reload(),
      });
    } catch (err) {
      console.error('Error deleting guests:', err);
      toast.error('Failed to delete guests');
    } finally {
      setGuestLoading(false);
      setDeleteModalOpen(false);
    }
  };

  const handleDownloadAllQRCodes = async () => {
    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');

      if (!token || !eventIdArray) {
        toast.error('Authentication required or no event IDs found');
        return;
      }

      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;

      if (!derivedEventId) {
        toast.error('No valid event ID found');
        return;
      }

      const response = await axios.get(`${API_BASE}/guest/download-all-qrcode/${derivedEventId}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 30000,
      });

      const { zipDownloadLink, async: isAsync, guestCount } = response.data;

      if (!zipDownloadLink) {
        toast.error('Download link not available');
        return;
      }

      if (isAsync) {
        toast.info(
          `Generating ZIP for ${guestCount} guests — this takes 1–3 minutes. Download will start automatically.`,
          { autoClose: 8000 }
        );
        const started = Date.now();
        const poll = async () => {
          try {
            const pollRes = await axios.get(`${API_BASE}/guest/zip-ready/${derivedEventId}`, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 10000,
            });
            if (pollRes.data?.ready && pollRes.data?.zipDownloadLink) {
              window.location.href = pollRes.data.zipDownloadLink;
              toast.success('ZIP is ready — downloading now!');
            } else if (Date.now() - started < 300000) {
              setTimeout(poll, 10000);
            } else {
              toast.error('ZIP generation timed out. Please try again.');
            }
          } catch {
            if (Date.now() - started < 300000) {
              setTimeout(poll, 10000);
            } else {
              toast.error('ZIP generation timed out. Please try again.');
            }
          }
        };
        setTimeout(poll, 15000);
      } else {
        window.location.href = zipDownloadLink;
        toast.success('QR codes download started!');
      }
    } catch (err: any) {
      console.error('Error downloading QR codes:', err);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        (err.code === 'ECONNABORTED' ? 'Request timed out — try again or use Batch Download' : 'Failed to download QR codes');
      toast.error(msg);
    } finally {
      setGuestLoading(false);
    }
  };

  const handleBatchDownloadQRCodes = async (startDate: string, endDate: string) => {
    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');

      if (!token || !eventIdArray) {
        toast.error('Authentication required or no event IDs found');
        return;
      }

      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;

      if (!derivedEventId) {
        toast.error('No valid event ID found');
        return;
      }

      const response = await axios.post(
        `${API_BASE}/guest/batch-qrcode-download/${derivedEventId}/timestamp`,
        { start: startDate, end: endDate },

        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 60000,
        }
      );

      if (response.data?.zipDownloadLink) {
        window.open(response.data.zipDownloadLink, '_blank');
        toast.success('Batch QR codes download started!');
      } else {
        toast.error('Download link not available');
      }
    } catch (err) {
      console.error('Error downloading batch QR codes:', err);
      toast.error('Failed to download batch QR codes');
    } finally {
      setGuestLoading(false);
    }
  };

  const handleSendEmails = async (guestIds: string[] | null) => {
    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');

      if (!token || !eventIdArray) {
        toast.error('Authentication required or no event IDs found');
        return;
      }

      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;

      if (!derivedEventId) {
        toast.error('No valid event ID found');
        return;
      }

      const response = await axios.post(
        `${API_BASE}/guest/resend-all-emails/${derivedEventId}`,
        guestIds ? { guestIds } : {},
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 30000,
        }
      );

      toast.success(response.data?.message || 'Sending emails started!');
      setEmailSendOpen(false);
    } catch (err: any) {
      console.error('Error sending emails:', err);
      toast.error(err.response?.data?.message || 'Failed to start sending emails');
    } finally {
      setGuestLoading(false);
    }
  };


  // Opens the self check-in kiosk with a check-in token limited to this
  // event (never the dashboard login, since the tablet is left with guests).
  const [kioskOpening, setKioskOpening] = useState(false);
  const handleOpenKiosk = async () => {
    const urlToken = new URLSearchParams(window.location.search).get('token');
    if (urlToken) {
      // Check-in staff already hold an event-scoped token.
      window.location.href = `https://softinvite-scan.vercel.app/kiosk?token=${urlToken}`;
      return;
    }
    const token = localStorage.getItem('token');
    let kioskEventId = eventId;
    try {
      if (!kioskEventId) {
        const parsed = JSON.parse(localStorage.getItem('allRowIds') || '[]');
        kioskEventId = Array.isArray(parsed) && parsed.length ? parsed[0] : '';
      }
    } catch {
      kioskEventId = '';
    }
    if (!token || !kioskEventId) {
      toast.error('Open an event first, then start the kiosk.');
      return;
    }
    setKioskOpening(true);
    try {
      const { data } = await axios.post<{ tempLink: string }>(
        `${API_BASE}/guest/generate-temp-link/${kioskEventId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const checkinToken = new URL(data.tempLink).searchParams.get('token');
      if (!checkinToken) throw new Error('No token');
      window.location.href = `https://softinvite-scan.vercel.app/kiosk?token=${checkinToken}`;
    } catch {
      toast.error('Could not open the kiosk. Please try again.');
      setKioskOpening(false);
    }
  };

  // Texts each guest a link to their QR code.
  const handleSendSms = async (guestIds: string[] | null) => {
    setGuestLoading(true);
    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');
      if (!token || !eventIdArray) {
        toast.error('Authentication required or no event IDs found');
        return;
      }
      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;
      if (!derivedEventId) {
        toast.error('No valid event ID found');
        return;
      }
      const response = await axios.post(
        `${API_BASE}/guest/send-sms/${derivedEventId}`,
        guestIds ? { guestIds } : {},
        { headers: { Authorization: `Bearer ${token}` }, timeout: 60000 }
      );
      if (response.data?.failed) toast.warning(response.data?.message);
      else toast.success(response.data?.message || 'SMS sent');
      setSmsSendOpen(false);
    } catch (err: any) {
      console.error('Error sending SMS:', err);
      toast.error(err.response?.data?.message || 'Failed to send SMS');
    } finally {
      setGuestLoading(false);
    }
  };

  const handleSendBulkWhatsApp = async () => {
    const token = localStorage.getItem('token');
    if (eventId && token && whatsappTemplateSamples.length === 0) {
      await fetchWhatsAppTemplateSamples(eventId, token);
    }
    setWhatsappSendOpen(true);
  };

  const handleConfirmBulkWhatsApp = async (
    templateName: string,
    templateVariables?: Record<string, string> | null,
    redirectUrl?: string | null,
    guestIds?: string[] | null
  ) => {
    setGuestLoading(true);
    setWhatsappSendOpen(false);

    try {
      const token = localStorage.getItem('token');
      const eventIdArray = localStorage.getItem('allRowIds');

      if (!token || !eventIdArray) {
        toast.error('Authentication required or no event IDs found');
        return;
      }

      const parsedIds = JSON.parse(eventIdArray);
      const derivedEventId = Array.isArray(parsedIds) && parsedIds.length > 0 ? parsedIds[0] : null;

      if (!derivedEventId) {
        toast.error('No valid event ID found');
        return;
      }

      const response = await axios.post(
        `${API_BASE}/whatsapp/send-bulk`,
        {
          eventId: derivedEventId,
          templateName,
          ...(templateVariables ? { templateVariables } : {}),
          ...(redirectUrl ? { redirectUrl } : {}),
          // When guestIds is provided (checkbox selection or date filter),
          // send only to those guests. Omitted = send to all (default).
          ...(guestIds && guestIds.length > 0 ? { guestIds } : {}),
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          timeout: 30000,
        }
      );

      toast.success(
        response.data.details?.[0]?.status === 'processing'
          ? `WhatsApp bulk send processing for ${response.data.total} guests. You will receive an email notification when complete.`
          : `WhatsApp bulk send completed! Sent: ${response.data.sent}, Failed: ${response.data.failed}`
      );

      // Refresh WhatsApp stats
      fetchWhatsAppStats(derivedEventId);
    } catch (err: any) {
      console.error('Error sending bulk WhatsApp:', err);
      toast.error(err.response?.data?.message || 'Failed to send WhatsApp messages');
    } finally {
      setGuestLoading(false);
    }
  };

  const getGuestsWithPhone = () => users.filter((user) => user.phone && user.phone.trim()).length;

  const fetchWhatsAppStats = async (currentEventId: string) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await axios.get(`${API_BASE}/whatsapp/status/${currentEventId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setWhatsappStats(response.data.stats);
    } catch (err) {
      console.error('Error fetching WhatsApp stats:', err);
    }
  };

  function tryDecodeToken(token: string) {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64));
    } catch (e) {
      console.error('Failed to decode token:', e);
      return null;
    }
  }

  const loadGuestData = useCallback(async (currentEventId: string) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setGuestLoading(true);
    setError(null);
    setUsers([]);

    try {
      const [guestRes, analyticsRes, eventRes] = await Promise.allSettled([
        fetch(`${API_BASE}/guest/events-guest/${currentEventId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API_BASE}/guest/event-analytics/${currentEventId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API_BASE}/events/events/${currentEventId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (guestRes.status === 'rejected') throw new Error(guestRes.reason?.message || 'Failed to load guests');
      if (!guestRes.value.ok) throw new Error(guestRes.value.statusText);

      const data = await guestRes.value.json();
      if (!data?.guests || !Array.isArray(data.guests)) throw new Error('Invalid API response format');

      setUsers(
        data.guests.map((guest: any) => ({
          id: guest._id,
          _id: guest._id,
          fullname: guest.fullname,
          TableNo: guest.TableNo,
          email: guest.email,
          phone: guest.phone,
          createdAt: new Date(guest.createdAt).toLocaleDateString(),
          createdAtRaw: guest.createdAt,
          checkedInAt: guest.checkedInAt,
          others: guest.others || '',
          status: guest.status,
          qrCode: guest.qrCode,
          eventId: currentEventId,
        }))
      );

      if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value.data);
      if (eventRes.status === 'fulfilled' && eventRes.value.data?.event) {
        setEventName(eventRes.value.data.event.name || 'Event Report');
        setEventDate(eventRes.value.data.event.date || '');
      }

      fetchWhatsAppStats(currentEventId);
      fetchWhatsAppTemplateSamples(currentEventId, token);
    } catch (err: any) {
      setError(err.message || 'Failed to load guests');
    } finally {
      setGuestLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectEvent = useCallback(
    (nextEventId: string) => {
      if (!nextEventId) return;
      setEventId(nextEventId);
      setFilterName('');
      localStorage.setItem('allRowIds', JSON.stringify([nextEventId]));
      loadGuestData(nextEventId);
    },
    [loadGuestData]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.removeItem('token');
      navigate('/sign-in');
    }, 1800000);

    const urlParams = new URLSearchParams(window.location.search);
    const tokenFromUrl = urlParams.get('token');
    const tokenFromStorage = localStorage.getItem('token');
    const token = tokenFromStorage || tokenFromUrl;

    if (!token) {
      setError('No token found. Please log in again.');
      return () => clearTimeout(timer);
    }

    setIsAdmin(!!tokenFromStorage);

    if (tokenFromStorage) {
      // Admin: load all events catalog then pick preferred
      const loadEventsCatalog = async () => {
        setEventsLoading(true);
        try {
          const storedIds = localStorage.getItem('allRowIds');
          let preferredEventId: string | null = null;
          if (storedIds) {
            try {
              const parsed = JSON.parse(storedIds);
              preferredEventId = Array.isArray(parsed) && parsed.length ? parsed[0] : null;
            } catch {
              preferredEventId = null;
            }
          }

          const eventsRes = await axios.get(`${API_BASE}/events/events`, {
            headers: { Authorization: `Bearer ${tokenFromStorage}` },
          });
          const nextEvents: EventCatalogRecord[] = Array.isArray(eventsRes.data?.events)
            ? eventsRes.data.events
            : [];
          setEvents(nextEvents);

          if (!nextEvents.length) {
            setError('No events available yet.');
            return;
          }

          const nextEventId =
            (preferredEventId && nextEvents.some((item) => item._id === preferredEventId)
              ? preferredEventId
              : null) ||
            nextEvents.find((item) => getEventStatusLabel(item) === 'Active')?._id ||
            nextEvents[0]?._id ||
            null;

          if (!nextEventId) {
            setError('No events available yet.');
            return;
          }

          setEventId(nextEventId);
          localStorage.setItem('allRowIds', JSON.stringify([nextEventId]));
          await loadGuestData(nextEventId);
        } catch (err: any) {
          setError(err?.response?.data?.message || 'Failed to load events');
        } finally {
          setEventsLoading(false);
        }
      };

      loadEventsCatalog();
    } else {
      // Temporary user: get eventId from token
      if (tokenFromUrl && !tokenFromStorage) {
        localStorage.setItem('token', tokenFromUrl);
      }
      const decoded = tryDecodeToken(token);
      if (decoded) {
        const currentEventId = decoded?.eventId || decoded?.event?._id;
        setUserEmail(decoded?.email || null);
        if (currentEventId) {
          setEventId(currentEventId);
          loadGuestData(currentEventId);
        } else {
          setError("No valid event ID found. Please ensure you're using a valid invitation link.");
        }
      }
    }

    return () => clearTimeout(timer);
  }, [navigate, loadGuestData]);

  const dataFiltered: UserProps[] = applyFilter({
    inputData: users,
    comparator: getComparator(table.order, table.orderBy),
    filterName,
  });

  const notFound = !dataFiltered.length && !!filterName;

  return (
    <DashboardContent>
      <Box display="flex" alignItems="center" mb={5}>
        <Typography
          variant="h4"
          flexGrow={1}
          padding={1}
          sx={{
            mt: {
              xs: -13,
              sm: -5,
            },
          }}
        >
          Guests
        </Typography>

        <Stack spacing={2}>
          <Grid container spacing={1}>
            {isAdmin && (
              <>
                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<Iconify icon="mingcute:add-line" />}
                    onClick={() => setOpen(true)}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Create Guest
                  </Button>
                  <EventModal open={open} handleClose={() => setOpen(false)} />
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="warning"
                    startIcon={<Iconify icon="uil:envelope-download" />}
                    onClick={handleButtonClick}
                    sx={{
                      color: '#ffff',
                      '&:hover': {
                        backgroundColor: '#FFC107',
                      },
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    {forceResend ? 'Force Re-Import' : 'Import Guest'}
                  </Button>
                  <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <input
                      type="checkbox"
                      id="forceResendCheck"
                      checked={forceResend}
                      onChange={(e) => setForceResend(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    <Typography
                      component="label"
                      htmlFor="forceResendCheck"
                      variant="caption"
                      sx={{ cursor: 'pointer', color: forceResend ? 'error.main' : 'text.secondary' }}
                    >
                      Force re-send duplicates
                    </Typography>
                  </Box>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="outlined"
                    startIcon={<Iconify icon="mdi:file-download-outline" />}
                    onClick={() => downloadImportTemplate(GUEST_IMPORT_TEMPLATE)}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Download Template
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="error"
                    startIcon={<Iconify icon="mingcute:delete-line" />}
                    onClick={() => setDeleteModalOpen(true)}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Delete All
                  </Button>
                  <DeleteConfirmModal
                    open={deleteModalOpen}
                    handleClose={() => setDeleteModalOpen(false)}
                    handleConfirm={handleDelete}
                  />
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<Iconify icon="uil:cloud-download" />}
                    onClick={handleDownloadAllQRCodes}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Download QR
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<Iconify icon="uil:cloud-download" />}
                    onClick={() => setBatchModalOpen(true)}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Batch Download
                  </Button>

                  <BatchDownloadModal
                    open={batchModalOpen}
                    onClose={() => setBatchModalOpen(false)}
                    onSubmit={handleBatchDownloadQRCodes}
                  />
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="info"
                    startIcon={<Iconify icon="material-symbols:download" />}
                    onClick={() => {
                      const reportDate = new Date().toLocaleDateString();
                      const csvContent = [
                        // Event Header
                        [`EVENT REPORT`],
                        [`Event Name: ${eventName}`],
                        [`Event Date: ${eventDate}`],
                        [`Report Generated: ${reportDate}`],
                        [''],
                        // Metrics Section
                        ['METRICS SUMMARY'],
                        [`Total Guests: ${analytics.totalGuests}`],
                        [`Checked-in Guests: ${analytics.checkedInGuests}`],
                        [`Unchecked Guests: ${analytics.unusedCodes}`],
                        [
                          `Check-in Rate: ${analytics.totalGuests > 0 ? Math.round((analytics.checkedInGuests / analytics.totalGuests) * 100) : 0}%`,
                        ],
                        [''],
                        // Guest List Header
                        ['GUEST LIST'],
                        [
                          'Name',
                          'Table No',
                          'Others',
                          'Email',
                          'Phone',
                          'Status',
                          'Created At',
                          'Checked In At',
                        ],
                        // Guest Data
                        ...users.map((user) => [
                          user.fullname,
                          user.TableNo || 'N/A',
                          user.others || 'N/A',
                          user.email || 'N/A',
                          user.phone || 'N/A',
                          user.status === 'checked-in' ? 'Checked In' : 'Pending',
                          user.createdAt,
                          user.checkedInAt
                            ? new Date(user.checkedInAt).toLocaleString()
                            : 'Not Checked In',
                        ]),
                      ]
                        .map((row) => row.map((cell) => `"${cell}"`).join(','))
                        .join('\n');

                      const blob = new Blob([csvContent], { type: 'text/csv' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${eventName.replace(/[^a-zA-Z0-9]/g, '_')}_Report_${new Date().toISOString().split('T')[0]}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      toast.success('Event report downloaded successfully!');
                    }}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Download Report
                  </Button>
                </Grid>


                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<Iconify icon="material-symbols:mail" />}
                    onClick={() => setEmailSendOpen(true)}
                    disabled={guestLoading}
                    sx={{
                      backgroundColor: '#ff5722',
                      '&:hover': {
                        backgroundColor: '#e64a19',
                      },
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Send Emails
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="outlined"
                    startIcon={<Iconify icon="material-symbols:mark-email-read-outline" />}
                    onClick={() => setEmailStatusOpen(true)}
                    disabled={!eventId}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                      width: '100%',
                    }}
                  >
                    Email Status
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="outlined"
                    color="secondary"
                    startIcon={<Iconify icon="mdi:chart-box-outline" />}
                    onClick={() => setDeliveryReportOpen(true)}
                    disabled={!eventId}
                    sx={{
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                      width: '100%',
                    }}
                  >
                    Delivery Report
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    startIcon={<Iconify icon="logos:whatsapp-icon" />}
                    onClick={handleSendBulkWhatsApp}
                    disabled={guestLoading}
                    sx={{
                      backgroundColor: '#25D366',
                      '&:hover': {
                        backgroundColor: '#128C7E',
                      },
                      color: '#fff',
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Send WhatsApp
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    startIcon={<Iconify icon="material-symbols:sms" />}
                    onClick={() => setSmsSendOpen(true)}
                    disabled={guestLoading}
                    sx={{
                      backgroundColor: '#6a1b9a',
                      '&:hover': {
                        backgroundColor: '#4a148c',
                      },
                      color: '#fff',
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Send SMS
                  </Button>
                </Grid>

                <Grid item xs={6} md={2.4}>
                  <Button
                    variant="contained"
                    startIcon={<Iconify icon="solar:clipboard-list-bold" />}
                    onClick={() => {
                      if (eventId) {
                        localStorage.setItem('allRowIds', JSON.stringify([eventId]));
                      }
                      navigate('/rsvp-admin');
                    }}
                    sx={{
                      backgroundColor: '#1976d2',
                      '&:hover': {
                        backgroundColor: '#115293',
                      },
                      color: '#fff',
                      fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                      padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                      letterSpacing: '0.2px',
                      textTransform: 'none',
                      minWidth: { xs: 'auto', sm: 'auto' },
                      height: { xs: '52px', sm: '40px', md: '48px' },
                    }}
                  >
                    Go to RSVP
                  </Button>
                </Grid>
              </>
            )}

            <Grid item xs={isAdmin ? 12 : 6} md={isAdmin ? 6 : 3}>
              <Button
                variant="contained"
                color="secondary"
                startIcon={<Iconify icon="fluent:qr-code-28-filled" />}
                onClick={() => {
                  const urlParams = new URLSearchParams(window.location.search);
                  const tokenFromUrl = urlParams.get('token');
                  const tokenFromStorage = localStorage.getItem('token');
                  const tokenToUse = tokenFromUrl || tokenFromStorage;

                  if (tokenToUse) {
                    window.location.href = `https://softinvite-scan.vercel.app?token=${tokenToUse}`;
                  } else {
                    toast.error('No token found. Please login again.');
                  }
                }}
                sx={{
                  backgroundColor: '#9c27b0',
                  '&:hover': {
                    backgroundColor: '#7b1fa2',
                  },
                  color: '#fff',
                  fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                  padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                  letterSpacing: '0.2px',
                  textTransform: 'none',
                  minWidth: { xs: 'auto', sm: 'auto' },
                  height: { xs: '52px', sm: '40px', md: '48px' },
                  width: isAdmin ? '100%' : 'auto',
                }}
              >
                Scan Guest
              </Button>
            </Grid>

            <Grid item xs={isAdmin ? 12 : 6} md={isAdmin ? 6 : 3}>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<Iconify icon="mdi:tablet-dashboard" />}
                onClick={handleOpenKiosk}
                disabled={kioskOpening}
                sx={{
                  fontSize: { xs: '0.75rem', sm: '0.875rem', md: '1rem' },
                  padding: { xs: '2px 6px', sm: '6px 8px', md: '8px 10px' },
                  letterSpacing: '0.2px',
                  textTransform: 'none',
                  minWidth: { xs: 'auto', sm: 'auto' },
                  height: { xs: '52px', sm: '40px', md: '48px' },
                  width: '100%',
                }}
              >
                {kioskOpening ? 'Opening kiosk…' : 'Self Check-in Kiosk'}
              </Button>
            </Grid>
          </Grid>
        </Stack>
      </Box>

      {/* Event Switcher — admin only */}
      {isAdmin && events.length > 0 && (
        <Card
          sx={{
            p: 2,
            mb: 3,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
          >
            <Typography variant="subtitle2" sx={{ whiteSpace: 'nowrap', minWidth: 100 }}>
              Browse Events
            </Typography>

            <Stack direction="row" spacing={1}>
              {(['all', 'active', 'expired'] as EventStatusFilter[]).map((f) => (
                <Button
                  key={f}
                  size="small"
                  variant={eventFilter === f ? 'contained' : 'outlined'}
                  color={f === 'active' ? 'success' : f === 'expired' ? 'error' : 'primary'}
                  onClick={() => setEventFilter(f)}
                  sx={{ textTransform: 'none', minWidth: 0 }}
                >
                  {f === 'all'
                    ? `All (${eventFilterCounts.all})`
                    : f === 'active'
                      ? `Active (${eventFilterCounts.active})`
                      : `Expired (${eventFilterCounts.expired})`}
                </Button>
              ))}
            </Stack>

            <TextField
              select
              size="small"
              label="Event"
              value={eventId || ''}
              onChange={(e) => handleSelectEvent(e.target.value)}
              disabled={eventsLoading || !filteredEvents.length}
              sx={{ minWidth: 280, flexGrow: 1 }}
              helperText={
                filteredEvents.length
                  ? `${filteredEvents.length} of ${events.length} events`
                  : eventFilter === 'active'
                    ? 'No active events'
                    : eventFilter === 'expired'
                      ? 'No expired events'
                      : 'No events'
              }
            >
              {filteredEvents.map((item) => (
                <MenuItem key={item._id} value={item._id}>
                  <Stack spacing={0.25}>
                    <Typography variant="body2" fontWeight={600}>
                      {item.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {`${formatEventDate(item.date)} • ${item.location || 'Venue not set'} • ${getEventStatusLabel(item)}`}
                    </Typography>
                  </Stack>
                </MenuItem>
              ))}
            </TextField>

            {eventId && (
              <Chip
                size="small"
                label={getEventStatusLabel(events.find((e) => e._id === eventId))}
                color={
                  getEventStatusLabel(events.find((e) => e._id === eventId)) === 'Active'
                    ? 'success'
                    : 'error'
                }
              />
            )}
          </Stack>
        </Card>
      )}

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid xs={12} sm={6} md={4}>
          <AnalyticsWidgetSummary
            title="Total Guests"
            total={analytics.totalGuests}
            percent={analytics.totalGuests}
            icon={<img alt="icon" src="/assets/icons/glass/ic-glass-users.svg" />}
            color="primary"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <AnalyticsWidgetSummary
            title="Checked-in Guests"
            total={analytics.checkedInGuests}
            percent={analytics.checkedInGuests}
            icon={<img alt="icon" src="/assets/icons/glass/ic-glass-buy.svg" />}
            color="success"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <AnalyticsWidgetSummary
            title="Unused Codes"
            total={analytics.unusedCodes}
            percent={analytics.unusedCodes}
            icon={<img alt="icon" src="/assets/icons/glass/ic-glass-message.svg" />}
            color="error"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <Box
            onClick={() => setWhatsappStatusOpen(true)}
            sx={{ cursor: 'pointer', '&:hover': { opacity: 0.8 } }}
          >
            <AnalyticsWidgetSummary
              title="WhatsApp Sent"
              total={whatsappStats.sent}
              percent={whatsappStats.sent}
              icon={<Iconify icon="logos:whatsapp-icon" />}
              color="success"
            />
          </Box>
        </Grid>
      </Grid>

      <Card>
        <UserTableToolbar
          numSelected={table.selected.length}
          filterName={filterName}
          onFilterName={(event: React.ChangeEvent<HTMLInputElement>) => {
            setFilterName(event.target.value);
            table.onResetPage();
          }}
          eventName={eventName}
          onDeleteSelected={isAdmin ? () => setBatchDeleteModalOpen(true) : undefined}
        />

        <Scrollbar>
          <TableContainer sx={{ overflow: 'unset' }}>
            <Table sx={{ minWidth: 800 }}>
              <UserTableHead
                order={table.order}
                orderBy={table.orderBy}
                rowCount={users.length}
                numSelected={table.selected.length}
                onSort={table.onSort}
                onSelectAllRows={
                  isAdmin
                    ? (checked) =>
                        table.onSelectAllRows(
                          checked,
                          users.map((user) => user.id)
                        )
                    : undefined
                }
                headLabel={[
                  ...(isAdmin ? [{ id: 'checkbox', label: '', align: 'center' }] : []),
                  { id: 'fullname', label: 'Full Name' },
                  { id: 'TableNo', label: 'Table No.' },
                  { id: 'phone', label: 'Number' },
                  { id: 'email', label: 'Email' },
                  { id: 'createdAt', label: 'Created At' },
                  { id: 'checkedInAt', label: 'Checked In At' },
                  ...(showOthersColumn ? [{ id: 'others', label: 'Others' }] : []),
                  { id: 'status', label: 'Status' },
                  ...(isAdmin ? [{ id: 'actions', label: 'Actions' }] : []),
                ]}
              />
              <TableBody>
                {guestLoading ? (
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
                        showActions={isAdmin}
                        showOthersColumn={showOthersColumn}
                      />
                    ))
                )}

                <TableEmptyRows
                  height={68}
                  emptyRows={emptyRows(table.page, table.rowsPerPage, users.length)}
                />

                {notFound && <TableNoData searchQuery={filterName} />}
              </TableBody>
            </Table>
          </TableContainer>
        </Scrollbar>

        <TablePagination
          component="div"
          page={table.page}
          count={users.length}
          rowsPerPage={table.rowsPerPage}
          onPageChange={table.onChangePage}
          rowsPerPageOptions={[5, 10, 25, 50, 100]}
          onRowsPerPageChange={table.onChangeRowsPerPage}
        />
      </Card>

      {/* Batch Delete Modal */}
      <BatchDeleteModal
        open={batchDeleteModalOpen}
        handleClose={() => setBatchDeleteModalOpen(false)}
        handleConfirm={handleBatchDelete}
        selectedCount={table.selected.length}
        loading={guestLoading}
      />

      {eventId && (
        <EmailStatusDialog
          open={emailStatusOpen}
          onClose={() => setEmailStatusOpen(false)}
          eventId={eventId}
        />
      )}
      {eventId && (
        <DeliveryReportDialog
          open={deliveryReportOpen}
          onClose={() => setDeliveryReportOpen(false)}
          eventId={eventId}
          eventName={eventName}
        />
      )}

      {/* WhatsApp Status Dialog */}
      {eventId && (
        <WhatsAppStatusDialog
          open={whatsappStatusOpen}
          onClose={() => setWhatsappStatusOpen(false)}
          eventId={eventId}
        />
      )}

      {/* WhatsApp Send Dialog */}
      <EmailSendDialog
        open={emailSendOpen}
        onClose={() => setEmailSendOpen(false)}
        onConfirm={handleSendEmails}
        loading={guestLoading}
        guests={users}
        selectedGuestIds={table.selected}
      />
      <SmsSendDialog
        open={smsSendOpen}
        onClose={() => setSmsSendOpen(false)}
        onConfirm={handleSendSms}
        loading={guestLoading}
        guests={users}
        selectedGuestIds={table.selected}
      />
      <WhatsAppSendDialog
        open={whatsappSendOpen}
        onClose={() => setWhatsappSendOpen(false)}
        onConfirm={handleConfirmBulkWhatsApp}
        guestCount={getGuestsWithPhone()}
        loading={guestLoading}
        templateSamples={whatsappTemplateSamples}
        guests={users}
        selectedGuestIds={table.selected}
      />
    </DashboardContent>
  );
}

// ----------------------------------------------------------------------

export function useTable() {
  const [page, setPage] = useState(0);
  const [orderBy, setOrderBy] = useState('fullname');
  const [rowsPerPage, setRowsPerPage] = useState(25);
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
