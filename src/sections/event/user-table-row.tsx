// import { useState, useCallback, useEffect } from 'react';
// import {
//   Popover,
//   TableRow,
//   Checkbox,
//   MenuList,
//   TableCell,
//   Typography,
//   IconButton,
//   MenuItem,
//   Dialog,
//   DialogTitle,
//   DialogContent,
//   DialogActions,
//   TextField,
//   Button,
// } from '@mui/material';
// import { menuItemClasses } from '@mui/material/MenuItem';
// import { toast } from 'react-toastify';
// import { Label } from 'src/components/label';
// import { Iconify } from 'src/components/iconify';
// import { useNavigate } from 'react-router-dom';
// import axios from 'axios';

// export type UserProps = {
//   id: string;
//   name: string;
//   status: string;
//   date: string;
//   createdAt: string;
//   location: string;
//   avatarUrl: string;
//   isVerified: boolean;
//   description: string;
//   iv: string;
// };

// type UserTableRowProps = {
//   row: UserProps;
//   selected: boolean;
//   onSelectRow: () => void;
// };

// export function UserTableRow({ row, selected, onSelectRow }: UserTableRowProps) {
//   const token = localStorage.getItem('token');
//   const navigate = useNavigate();

//   const [openPopover, setOpenPopover] = useState<HTMLButtonElement | null>(null);
//   const [tempLink, setTempLink] = useState<string | null>(null);
//   const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
//   const [openDialog, setOpenDialog] = useState(false);
//   const [openConfirmDialog, setOpenConfirmDialog] = useState(false);

//   const [editName, setEditName] = useState(row.name);
//   const [editDate, setEditDate] = useState(row.date);
//   const [editLocation, setEditLocation] = useState(row.location);
//   const [editDescription, setEditDescription] = useState(row.description);
//   const [editIv, setEditIv] = useState(row.iv);

//   useEffect(() => {
//     const storedIds = JSON.parse(localStorage.getItem('allRowIds') || '[]');
//     if (!storedIds.includes(row.id)) {
//       storedIds.push(row.id);
//       localStorage.setItem('allRowIds', JSON.stringify(storedIds));
//     }
//   }, [row.id]);

//   const handleOpenPopover = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
//     setOpenPopover(event.currentTarget);
//   }, []);

//   const handleClosePopover = useCallback(() => {
//     setOpenPopover(null);
//   }, []);

//   const handleOpenEditDialog = useCallback(() => {
//     setOpenDialog(true);
//     handleClosePopover();
//   }, [handleClosePopover]);

//   const handleCloseDialog = useCallback(() => {
//     setOpenDialog(false);
//   }, []);

//   const formData = new FormData();
// formData.append("name", editName);
// formData.append("date", editDate);
// formData.append("location", editLocation);
// formData.append("description", editDescription);
// if (editIv) {
//   formData.append("iv", editIv); // must be a File/Blob, not a string
// }

//   const handleSubmitEdit = useCallback(async () => {
//     try {
//       const response = await fetch(`https://292x833w13.execute-api.us-east-2.amazonaws.com/events/update/${row.id}`, {
//         method: 'PUT',
//         headers: {
//           'Content-Type': 'application/json',
//           Authorization: `Bearer ${token}`,
//         },
//          body: formData,
//       });

//       if (!response.ok) throw new Error(`Failed to update event: ${response.statusText}`);

//       toast.success('Edited successfully!', {
//         position: 'top-right',
//         autoClose: 3000,
//         onClose: () => window.location.reload(),
//       });
//     } catch (error) {
//       toast.error('Failed to edit event. Please try again.', {
//         position: 'top-right',
//         autoClose: 3000,
//       });
//     } finally {
//       handleCloseDialog();
//     }
//   }, [row.id, token, editName, editDate, editLocation, editDescription, editIv, handleCloseDialog]);

//   const handleGenerateTempLink = useCallback(async () => {
//     try {
//       const { data } = await axios.post<{ tempLink: string }>(
//         `https://292x833w13.execute-api.us-east-2.amazonaws.com/guest/generate-temp-link/${row.id}`,
//         {},
//         { headers: { Authorization: `Bearer ${token}` } }
//       );
//       setTempLink(data.tempLink);
//       setIsLinkDialogOpen(true);
//       toast.success('Link generated!', { position: 'top-right', autoClose: 2000 });
//     } catch {
//       toast.error('Could not generate link.', { position: 'top-right' });
//     } finally {
//       handleClosePopover();
//     }
//   }, [row.id, token, handleClosePopover]);

//   const handleCopyLink = () => {
//     if (!tempLink) return;
//     navigator.clipboard.writeText(tempLink).then(() => {
//       toast.success('Copied to clipboard!', { position: 'top-right', autoClose: 1500 });
//     });
//   };

//   const handleCloseLinkDialog = () => {
//     setIsLinkDialogOpen(false);
//   };

//   const handleDelete = useCallback(() => {
//     setOpenConfirmDialog(true);
//     handleClosePopover();
//   }, [handleClosePopover]);

//   const confirmDelete = useCallback(async () => {
//     try {
//       const response = await fetch(
//         `https://292x833w13.execute-api.us-east-2.amazonaws.com/events/events/${row.id}`,
//         {
//           method: 'DELETE',
//           headers: { Authorization: `Bearer ${token}` },
//         }
//       );

//       if (!response.ok) throw new Error('Failed to delete event');

//       localStorage.removeItem('allRowIds');
//       toast.success('Deleted successfully!', { position: 'top-right', autoClose: 2000 });
//       window.location.reload();
//     } catch (error) {
//       toast.error('Failed to delete event', { position: 'top-right', autoClose: 3000 });
//     } finally {
//       setOpenConfirmDialog(false);
//     }
//   }, [row.id, token]);

//   const handleGoToGuest = useCallback(() => {
//     localStorage.setItem('allRowIds', JSON.stringify([row.id]));
//     navigate('/guest');
//   }, [row.id, navigate]);

//   return (
//     <>
//       <TableRow hover tabIndex={-1} role="checkbox" selected={selected}>
//         <TableCell padding="checkbox">
//           <Checkbox disableRipple checked={selected} onChange={onSelectRow} />
//         </TableCell>
//         <TableCell>{row.id}</TableCell>
//         <TableCell>{row.name}</TableCell>
//         <TableCell>{row.location}</TableCell>
//         <TableCell>{row.date}</TableCell>
//         <TableCell>{row.createdAt}</TableCell>
//         <TableCell sx={{ whiteSpace: 'pre-line' }}>{row.description}</TableCell>
//         <TableCell>
//           <Label color={(row.status === 'banned' && 'error') || 'success'}>{row.status}</Label>
//         </TableCell>
//         <TableCell align="right">
//           <IconButton onClick={handleOpenPopover}>
//             <Iconify icon="eva:more-vertical-fill" />
//           </IconButton>
//         </TableCell>
//       </TableRow>

//       <Popover open={!!openPopover} anchorEl={openPopover} onClose={handleClosePopover}>
//         <MenuList sx={{ p: 1 }}>
//           <MenuItem onClick={handleOpenEditDialog}>Edit</MenuItem>
//           <MenuItem onClick={handleGoToGuest}>Go to Guest</MenuItem>
//           <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>Delete</MenuItem>
//           <MenuItem onClick={handleGenerateTempLink} sx={{ color: 'success.main' }}>Generate Link</MenuItem>
//         </MenuList>
//       </Popover>

//       <Dialog open={openDialog} onClose={handleCloseDialog}>
//         <DialogTitle>Edit Event</DialogTitle>
//         <DialogContent>
//           <TextField margin="dense" label="Name" fullWidth value={editName} onChange={(e) => setEditName(e.target.value)} />
//           <TextField margin="dense" label="Date" fullWidth value={editDate} onChange={(e) => setEditDate(e.target.value)} />
//           <TextField margin="dense" label="Location" fullWidth value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
//           <TextField margin="dense" label="Description" fullWidth multiline value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
//           <Typography variant="subtitle1" sx={{ mt: 2 }}>Replace IV Image (PNG):</Typography>
//           <input
//             accept="image/png"
//             type="file"
//             onChange={(e) => {
//               const file = e.target.files?.[0];
//               if (!file) return;
//               const reader = new FileReader();
//               reader.onloadend = () => setEditIv(reader.result as string);
//               reader.readAsDataURL(file);
//             }}
//             style={{ marginTop: 8, marginBottom: 12 }}
//           />
//           {editIv && <img src={editIv} alt="IV Preview" style={{ width: '100%', borderRadius: 8 }} />}
//         </DialogContent>
//         <DialogActions>
//           <Button onClick={handleCloseDialog}>Cancel</Button>
//           <Button onClick={handleSubmitEdit} variant="contained">Save</Button>
//         </DialogActions>
//       </Dialog>

//       <Dialog open={isLinkDialogOpen} onClose={handleCloseLinkDialog}>
//         <DialogTitle>Temporary Link</DialogTitle>
//         <DialogContent>
//           <TextField
//             fullWidth
//             multiline
//             value={tempLink || ''}
//             InputProps={{ readOnly: true }}
//             onFocus={(e) => e.currentTarget.select()}
//           />
//         </DialogContent>
//         <DialogActions>
//           <Button onClick={handleCopyLink}>Copy</Button>
//           <Button onClick={handleCloseLinkDialog}>Close</Button>
//         </DialogActions>
//       </Dialog>

//       <Dialog open={openConfirmDialog} onClose={() => setOpenConfirmDialog(false)}>
//         <DialogTitle>Confirm Deletion</DialogTitle>
//         <DialogContent>Are you sure you want to delete <strong>{row.name}</strong>? This action cannot be undone.</DialogContent>
//         <DialogActions>
//           <Button onClick={() => setOpenConfirmDialog(false)} color="inherit">Cancel</Button>
//           <Button onClick={confirmDelete} variant="contained" color="error">Yes, Delete</Button>
//         </DialogActions>
//       </Dialog>
//     </>
//   );
// }

import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import {
  Box,
  Popover,
  TableRow,
  Checkbox,
  MenuList,
  TableCell,
  Typography,
  IconButton,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControlLabel,
} from '@mui/material';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { API_BASE } from '../../utils/apiBase';
import { uploadEventAsset } from '../../utils/event-asset-upload';
import WhatsAppRepliesModal from './view/WhatsAppRepliesModal';

export type UserProps = {
  id: string;
  name: string;
  status: string;
  date: string;
  /** Optional free-text start time. */
  time?: string | null;
  createdAt: string;
  location: string;
  avatarUrl?: string;
  isVerified?: boolean;
  description: string;
  iv?: string;
  servicePackage?: string;
  channelConfig?: any;
  messageCycle?: number;
  rsvpDeadline?: string;
  eventEndDate?: string;
  customMessageSequence?: any;
  emailSenderMode?: 'softinvites' | 'event' | 'custom';
  emailSenderName?: string;
  smsFallbackEnabled?: boolean;
  /** SMS backup is on unless this is true. */
  smsFallbackDisabled?: boolean;
};

type UserTableRowProps = {
  row: UserProps;
  selected: boolean;
  onSelectRow: () => void;
};

export function UserTableRow({ row, selected, onSelectRow }: UserTableRowProps) {
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  const [openPopover, setOpenPopover] = useState<HTMLButtonElement | null>(null);
  const [tempLink, setTempLink] = useState<string | null>(null);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
  const [openRepliesModal, setOpenRepliesModal] = useState(false);

  const [editName, setEditName] = useState(row.name);
  const [editDate, setEditDate] = useState(row.date);
  const [editTime, setEditTime] = useState(row.time || '');
  const [editLocation, setEditLocation] = useState(row.location);
  const [editDescription, setEditDescription] = useState(row.description);
  const [editIv, setEditIv] = useState<File | null>(null); // 👈 File object
  const [editIvPreview, setEditIvPreview] = useState<string | null>(row.iv || null); // 👈 preview
  const [editEventMode, setEditEventMode] = useState<'full-rsvp' | 'invitation-only'>(
    row.servicePackage === 'invitation-only' ? 'invitation-only' : 'full-rsvp'
  );
  const [editEnableWhatsApp, setEditEnableWhatsApp] = useState(
    !!row.channelConfig?.whatsapp?.enabled
  );
  const [editEnableSms, setEditEnableSms] = useState(!!row.channelConfig?.bulkSms?.enabled);
  // Sender name on this event's guest emails; the address stays info@softinvite.com.
  const [editEmailSenderMode, setEditEmailSenderMode] = useState<
    'softinvites' | 'event' | 'custom'
  >(row.emailSenderMode || 'softinvites');
  const [editEmailSenderName, setEditEmailSenderName] = useState(row.emailSenderName || '');
  const [editSmsFallback, setEditSmsFallback] = useState(row.smsFallbackDisabled !== true);

  useEffect(() => {
    const storedIds = JSON.parse(localStorage.getItem('allRowIds') || '[]');
    if (!storedIds.includes(row.id)) {
      storedIds.push(row.id);
      localStorage.setItem('allRowIds', JSON.stringify(storedIds));
    }
  }, [row.id]);


  const handleOpenPopover = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    setOpenPopover(event.currentTarget);
  }, []);

  const handleClosePopover = useCallback(() => {
    setOpenPopover(null);
  }, []);

  const handleOpenEditDialog = useCallback(() => {
    setOpenDialog(true);
    handleClosePopover();
  }, [handleClosePopover]);

  const handleCloseDialog = useCallback(() => {
    setOpenDialog(false);
  }, []);

  // ✅ Submit handler with FormData
  // ✅ Submit handler with FormData

  const handleSubmitEdit = useCallback(async () => {
    try {
      const formData = new FormData();
      formData.append('id', row.id); // 👈 now required
      formData.append('name', editName);
      formData.append('date', editDate);
      // Always sent from this dialog, so clearing the box removes the time.
      formData.append('time', editTime.trim());
      formData.append('location', editLocation);
      formData.append('description', editDescription);
      formData.append('servicePackage', editEventMode);
      formData.append('emailSenderMode', editEmailSenderMode);
      formData.append('emailSenderName', editEmailSenderName.trim());
      formData.append('smsFallbackDisabled', String(!editSmsFallback));

      const channelConfig = {
        email: { enabled: true, required: true, trackingEnabled: true },
        whatsapp: {
          enabled: editEventMode === 'full-rsvp' ? editEnableWhatsApp : false,
          optInRequired: true,
        },
        bulkSms: {
          enabled: editEventMode === 'full-rsvp' ? editEnableSms : false,
          optInRequired: true,
        },
      };
      formData.append('channelConfig', JSON.stringify(channelConfig));

      if (editIv) {
        const uploadedIv = await uploadEventAsset({
          token: token || '',
          file: editIv,
          assetType: 'iv',
          eventRef: row.id,
        });
        formData.append('ivUrl', uploadedIv.url);
      }

      const response = await fetch(`${API_BASE}/events/update`, {
        method: 'PUT', // only PUT, since your backend supports PUT and POST
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => null);
        const message = err?.details ? `${err.message} ${err.details}` : err?.message;
        throw new Error(message || `Failed to update event: ${response.statusText}`);
      }

      toast.success('Edited successfully!', {
        position: 'top-right',
        autoClose: 3000,
        onClose: () => window.location.reload(),
      });
    } catch (error) {
      console.error('Update failed:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to edit event. Please try again.', {
        position: 'top-right',
        autoClose: 3000,
      });
    } finally {
      handleCloseDialog();
    }
  }, [
    row.id,
    token,
    editName,
    editDate,
    editTime,
    editLocation,
    editDescription,
    editIv,
    editEventMode,
    editEnableWhatsApp,
    editEnableSms,
    editEmailSenderMode,
    editEmailSenderName,
    editSmsFallback,
    handleCloseDialog,
  ]);

  const handleGenerateTempLink = useCallback(async () => {
    try {
      const { data } = await axios.post<{ tempLink: string }>(
        `${API_BASE}/guest/generate-temp-link/${row.id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setTempLink(data.tempLink);
      setIsLinkDialogOpen(true);
      toast.success('Link generated!', { position: 'top-right', autoClose: 2000 });
    } catch {
      toast.error('Could not generate link.', { position: 'top-right' });
    } finally {
      handleClosePopover();
    }
  }, [row.id, token, handleClosePopover]);

  const handleCopyLink = () => {
    if (!tempLink) return;
    navigator.clipboard.writeText(tempLink).then(() => {
      toast.success('Copied to clipboard!', { position: 'top-right', autoClose: 1500 });
    });
  };

  const handleCloseLinkDialog = () => {
    setIsLinkDialogOpen(false);
  };

  const handleDelete = useCallback(() => {
    setOpenConfirmDialog(true);
    handleClosePopover();
  }, [handleClosePopover]);

  const confirmDelete = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/events/events/${row.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to delete event');

      localStorage.removeItem('allRowIds');
      toast.success('Deleted successfully!', { position: 'top-right', autoClose: 2000 });
      window.location.reload();
    } catch (error) {
      toast.error('Failed to delete event', { position: 'top-right', autoClose: 3000 });
    } finally {
      setOpenConfirmDialog(false);
    }
  }, [row.id, token]);

  const handleGoToRsvp = useCallback(() => {
    localStorage.setItem('allRowIds', JSON.stringify([row.id]));
    navigate('/rsvp-admin');
    handleClosePopover();
  }, [row.id, navigate, handleClosePopover]);

  const handleGoToGuest = useCallback(() => {
    localStorage.setItem('allRowIds', JSON.stringify([row.id]));
    navigate('/guest');
    handleClosePopover();
  }, [row.id, navigate, handleClosePopover]);

  return (
    <>
      <TableRow
        hover
        tabIndex={-1}
        role="checkbox"
        selected={selected}
        sx={{
          ...(row.status === 'Expired' && {
            backgroundColor: 'rgba(255, 0, 0, 0.05)',
            '&:hover': {
              backgroundColor: 'rgba(255, 0, 0, 0.1)',
            },
          }),
        }}
      >
        <TableCell padding="checkbox">
          <Checkbox disableRipple checked={selected} onChange={onSelectRow} />
        </TableCell>
        <TableCell>{row.id}</TableCell>
        <TableCell>{row.name}</TableCell>
        <TableCell>{row.location}</TableCell>
        <TableCell>{row.date}</TableCell>
        <TableCell>{row.createdAt}</TableCell>
        <TableCell sx={{ whiteSpace: 'pre-line' }}>{row.description}</TableCell>
        <TableCell>
          <Label
            color={
              row.status === 'Expired' ? 'error' : row.status === 'Active' ? 'success' : 'warning'
            }
            title={
              row.status === 'Expired'
                ? `Event expired 2 days after ${row.date}`
                : row.status === 'Active'
                  ? `Event expires 2 days after ${row.date}`
                  : 'Event is inactive'
            }
          >
            {row.status}
          </Label>
        </TableCell>
        <TableCell align="right">
          <IconButton onClick={handleOpenPopover}>
            <Iconify icon="eva:more-vertical-fill" />
          </IconButton>
        </TableCell>
      </TableRow>

      <Popover open={!!openPopover} anchorEl={openPopover} onClose={handleClosePopover}>
        <MenuList sx={{ p: 1 }}>
          <MenuItem onClick={handleGoToRsvp}>Go to RSVP</MenuItem>
          <MenuItem onClick={handleGoToGuest}>Go to Guest</MenuItem>
          <MenuItem onClick={handleOpenEditDialog}>Edit</MenuItem>
          <MenuItem
            onClick={() => { handleClosePopover(); setOpenRepliesModal(true); }}
            sx={{ color: 'success.main' }}
          >
            <Iconify icon="logos:whatsapp-icon" sx={{ mr: 1 }} />
            WhatsApp Replies
          </MenuItem>
          <MenuItem onClick={handleDelete} sx={{ color: 'error.main' }}>
            Delete
          </MenuItem>
          <MenuItem onClick={handleGenerateTempLink} sx={{ color: 'success.main' }}>
            Generate Link
          </MenuItem>
        </MenuList>
      </Popover>

      <WhatsAppRepliesModal
        open={openRepliesModal}
        onClose={() => setOpenRepliesModal(false)}
        eventId={row.id}
        eventName={row.name}
      />

      {/* ✅ Edit Dialog */}
      <Dialog open={openDialog} onClose={handleCloseDialog}>
        <DialogTitle>Edit Event</DialogTitle>
        <DialogContent>
          <TextField
            margin="dense"
            label="Name"
            fullWidth
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Date"
            fullWidth
            value={editDate}
            onChange={(e) => setEditDate(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Time (optional)"
            fullWidth
            value={editTime}
            onChange={(e) => setEditTime(e.target.value)}
            placeholder="e.g. 6:00 PM"
            helperText="Optional. Shown in guest SMS. Leave blank if not needed."
            inputProps={{ maxLength: 40 }}
          />
          <TextField
            margin="dense"
            label="Location"
            fullWidth
            value={editLocation}
            onChange={(e) => setEditLocation(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            multiline
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
          />
          <TextField
            margin="dense"
            label="RSVP Mode"
            select
            fullWidth
            value={editEventMode}
            onChange={(e) => setEditEventMode(e.target.value as 'full-rsvp' | 'invitation-only')}
          >
            <MenuItem value="full-rsvp">RSVP With Scheduler</MenuItem>
            <MenuItem value="invitation-only">Invitation Only</MenuItem>
          </TextField>
          {editEventMode === 'full-rsvp' && (
            <>
              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                Optional Channels (email is always included)
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={editEnableWhatsApp}
                    onChange={(e) => setEditEnableWhatsApp(e.target.checked)}
                  />
                }
                label="Enable WhatsApp"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={editEnableSms}
                    onChange={(e) => setEditEnableSms(e.target.checked)}
                  />
                }
                label="Enable SMS"
              />
            </>
          )}
          <TextField
            margin="dense"
            label="Email Sender Name"
            select
            fullWidth
            value={editEmailSenderMode}
            onChange={(e) =>
              setEditEmailSenderMode(e.target.value as 'softinvites' | 'event' | 'custom')
            }
            helperText={`Guests will see emails from "${
              editEmailSenderMode === 'event'
                ? editName.trim() || 'the event title'
                : editEmailSenderMode === 'custom'
                  ? editEmailSenderName.trim() || 'SoftInvites'
                  : 'SoftInvites'
            }"`}
          >
            <MenuItem value="softinvites">SoftInvites</MenuItem>
            <MenuItem value="event">Event title</MenuItem>
            <MenuItem value="custom">Custom name</MenuItem>
          </TextField>
          {editEmailSenderMode === 'custom' && (
            <TextField
              margin="dense"
              label="Custom sender name"
              fullWidth
              value={editEmailSenderName}
              onChange={(e) => setEditEmailSenderName(e.target.value)}
              inputProps={{ maxLength: 70 }}
              placeholder="e.g. The Odunsi & Cole Family"
            />
          )}
          <FormControlLabel
            sx={{ mt: 1, alignItems: 'flex-start' }}
            control={
              <Checkbox
                checked={editSmsFallback}
                onChange={(e) => setEditSmsFallback(e.target.checked)}
                sx={{ pt: 0.5 }}
              />
            }
            label={
              <Box>
                <Typography variant="body2">SMS backup when WhatsApp fails</Typography>
                <Typography variant="caption" color="text.secondary">
                  On by default. If a guest&apos;s WhatsApp message is not delivered, they get one
                  SMS with their link. SMS is charged per message (about $0.39 per part to Nigeria
                  via Twilio).
                </Typography>
              </Box>
            }
          />
          <Typography variant="subtitle1" sx={{ mt: 2 }}>
            Replace Invitation Image (JPEG/PNG/WEBP):
          </Typography>
          <input
            accept="image/jpeg,image/jpg,image/png,image/webp"
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
              if (!allowed.includes(file.type)) {
                toast.error('Only JPEG, PNG, or WEBP images are allowed for the invitation image.', {
                  position: 'top-right',
                  autoClose: 3000,
                });
                e.target.value = '';
                return;
              }
              setEditIv(file);
              const reader = new FileReader();
              reader.onloadend = () => setEditIvPreview(reader.result as string);
              reader.readAsDataURL(file);
            }}
            style={{ marginTop: 8, marginBottom: 12 }}
          />
          {editIvPreview && (
            <img src={editIvPreview} alt="IV Preview" style={{ width: '100%', borderRadius: 8 }} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmitEdit} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Temp Link Dialog */}
      <Dialog open={isLinkDialogOpen} onClose={handleCloseLinkDialog}>
        <DialogTitle>Temporary Link</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            value={tempLink || ''}
            InputProps={{ readOnly: true }}
            onFocus={(e) => e.currentTarget.select()}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCopyLink}>Copy</Button>
          <Button onClick={handleCloseLinkDialog}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={openConfirmDialog} onClose={() => setOpenConfirmDialog(false)}>
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          Are you sure you want to delete <strong>{row.name}</strong>? This action cannot be undone.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenConfirmDialog(false)} color="inherit">
            Cancel
          </Button>
          <Button onClick={confirmDelete} variant="contained" color="error">
            Yes, Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
