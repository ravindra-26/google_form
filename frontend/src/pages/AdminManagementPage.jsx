import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import RefreshIcon from "@mui/icons-material/Refresh";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Link as RouterLink } from "react-router-dom";
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminUsers,
  updateAdminUser,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

const USERNAME_REGEX = /^[A-Za-z0-9_.-]{3,100}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

export default function AdminManagementPage() {
  const { admin: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  // Create Dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: "",
    email: "",
    full_name: "",
    password: "",
  });
  const [createErrors, setCreateErrors] = useState({});
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Edit Dialog state
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ username: "", email: "", full_name: "" });
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (message, severity = "success") => {
    setSnackbar({ open: true, message, severity });
  };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchAdminUsers();
      setUsers(data);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Failed to load admin accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const validateCreate = () => {
    const errs = {};
    if (!USERNAME_REGEX.test(createForm.username.trim())) {
      errs.username = "Username must be 3-100 chars (letters, numbers, '.', '_', '-').";
    }
    if (!EMAIL_REGEX.test(createForm.email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (!PASSWORD_REGEX.test(createForm.password)) {
      errs.password = "Password must be at least 8 chars with 1 letter and 1 number.";
    }
    setCreateErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (!validateCreate()) return;

    setCreating(true);
    try {
      await createAdminUser({
        username: createForm.username.trim(),
        email: createForm.email.trim().toLowerCase(),
        full_name: createForm.full_name.trim() || "Administrator",
        password: createForm.password,
      });
      setCreateOpen(false);
      setCreateForm({ username: "", email: "", full_name: "", password: "" });
      setCreateErrors({});
      showToast("New admin account created successfully.");
      await loadUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to create admin account.", "error");
    } finally {
      setCreating(false);
    }
  };

  const openEditDialog = (user) => {
    setEditTarget(user);
    setEditForm({
      username: user.username,
      email: user.email,
      full_name: user.full_name || "",
    });
    setEditErrors({});
  };

  const validateEdit = () => {
    const errs = {};
    if (!USERNAME_REGEX.test(editForm.username.trim())) {
      errs.username = "Username must be 3-100 chars (letters, numbers, '.', '_', '-').";
    }
    if (!EMAIL_REGEX.test(editForm.email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (!editForm.full_name.trim() || editForm.full_name.trim().length < 2) {
      errs.full_name = "Full name must be at least 2 characters.";
    }
    setEditErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!editTarget || !validateEdit()) return;

    setSavingEdit(true);
    try {
      await updateAdminUser(editTarget.id, {
        username: editForm.username.trim(),
        email: editForm.email.trim().toLowerCase(),
        full_name: editForm.full_name.trim(),
      });
      setEditTarget(null);
      showToast("Admin account updated successfully.");
      await loadUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to update admin account.", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      const updated = await updateAdminUser(user.id, { is_active: !user.is_active });
      showToast(
        `Admin '${updated.username}' ${updated.is_active ? "activated" : "deactivated"}.`
      );
      await loadUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Could not update admin status.", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteAdminUser(deleteTarget.id);
      setDeleteTarget(null);
      showToast(res?.message || "Admin account deleted.");
      await loadUsers();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to delete admin account.", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <div>
          <Button
            component={RouterLink}
            to="/admin/dashboard"
            startIcon={<ArrowBackIcon />}
            size="small"
            sx={{ mb: 0.5, pl: 0 }}
          >
            Back to Dashboard
          </Button>
          <Typography variant="h4" color="primary.dark">
            Admin Account Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Create administrator accounts, edit credentials, activate/deactivate access, or remove users.
          </Typography>
        </div>

        <Stack direction="row" spacing={1.5}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={loadUsers} disabled={loading}>
            Refresh
          </Button>
          <Button
            variant="contained"
            startIcon={<PersonAddIcon />}
            onClick={() => setCreateOpen(true)}
            sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
          >
            Create Admin
          </Button>
        </Stack>
      </Stack>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setErrorMsg("")}>
          {errorMsg}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          overflow: "hidden",
        }}
      >
        <TableContainer>
          <Table sx={{ minWidth: 760 }}>
            <TableHead sx={{ bgcolor: "#F8FAFC" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Username</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Full Name</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Active Toggle</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={30} />
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    No admin accounts found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const isSelf = currentAdmin?.id === user.id;
                  return (
                    <TableRow key={user.id} hover>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={700}>
                            {user.username}
                          </Typography>
                          {isSelf && <Chip label="You" size="small" color="primary" variant="outlined" />}
                        </Stack>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.full_name}</TableCell>
                      <TableCell>
                        <Chip label={user.role} size="small" color="secondary" variant="outlined" />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={user.is_active ? "success" : "default"}
                          label={user.is_active ? "Active" : "Inactive"}
                        />
                      </TableCell>
                      <TableCell>
                        <Tooltip
                          title={
                            isSelf
                              ? "You cannot deactivate your own account"
                              : user.is_active
                              ? "Deactivate admin"
                              : "Activate admin"
                          }
                        >
                          <span>
                            <Switch
                              checked={user.is_active}
                              disabled={isSelf}
                              onChange={() => handleToggleActive(user)}
                              color="primary"
                            />
                          </span>
                        </Tooltip>
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title="Edit Admin">
                            <IconButton
                              size="small"
                              color="secondary"
                              onClick={() => openEditDialog(user)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip
                            title={
                              isSelf ? "Cannot delete your own active account" : "Delete Admin"
                            }
                          >
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                disabled={isSelf}
                                onClick={() => setDeleteTarget(user)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Create Admin Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleCreateSubmit} noValidate>
          <DialogTitle>Create New Admin Account</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <TextField
                required
                label="Username"
                value={createForm.username}
                onChange={(e) => {
                  setCreateForm((prev) => ({ ...prev, username: e.target.value }));
                  if (createErrors.username) setCreateErrors((prev) => ({ ...prev, username: "" }));
                }}
                error={Boolean(createErrors.username)}
                helperText={createErrors.username}
              />
              <TextField
                required
                label="Email Address"
                type="email"
                value={createForm.email}
                onChange={(e) => {
                  setCreateForm((prev) => ({ ...prev, email: e.target.value }));
                  if (createErrors.email) setCreateErrors((prev) => ({ ...prev, email: "" }));
                }}
                error={Boolean(createErrors.email)}
                helperText={createErrors.email}
              />
              <TextField
                label="Full Name"
                placeholder="Administrator"
                value={createForm.full_name}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))}
              />
              <TextField
                required
                label="Password"
                type={showCreatePassword ? "text" : "password"}
                value={createForm.password}
                onChange={(e) => {
                  setCreateForm((prev) => ({ ...prev, password: e.target.value }));
                  if (createErrors.password) setCreateErrors((prev) => ({ ...prev, password: "" }));
                }}
                error={Boolean(createErrors.password)}
                helperText={
                  createErrors.password || "Min 8 chars, include at least 1 letter and 1 number."
                }
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowCreatePassword((prev) => !prev)}
                        edge="end"
                        aria-label="toggle password visibility"
                      >
                        {showCreatePassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creating}>
              {creating ? "Creating..." : "Create Admin"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit Admin Dialog */}
      <Dialog open={Boolean(editTarget)} onClose={() => setEditTarget(null)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleEditSubmit} noValidate>
          <DialogTitle>Edit Admin Account</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <TextField
                required
                label="Username"
                value={editForm.username}
                onChange={(e) => {
                  setEditForm((prev) => ({ ...prev, username: e.target.value }));
                  if (editErrors.username) setEditErrors((prev) => ({ ...prev, username: "" }));
                }}
                error={Boolean(editErrors.username)}
                helperText={editErrors.username}
              />
              <TextField
                required
                label="Email Address"
                type="email"
                value={editForm.email}
                onChange={(e) => {
                  setEditForm((prev) => ({ ...prev, email: e.target.value }));
                  if (editErrors.email) setEditErrors((prev) => ({ ...prev, email: "" }));
                }}
                error={Boolean(editErrors.email)}
                helperText={editErrors.email}
              />
              <TextField
                required
                label="Full Name"
                value={editForm.full_name}
                onChange={(e) => {
                  setEditForm((prev) => ({ ...prev, full_name: e.target.value }));
                  if (editErrors.full_name) setEditErrors((prev) => ({ ...prev, full_name: "" }));
                }}
                error={Boolean(editErrors.full_name)}
                helperText={editErrors.full_name}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Admin Account Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to permanently delete admin account{" "}
            <strong>{deleteTarget?.username}</strong> ({deleteTarget?.email})? This action cannot be
            undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleting}
            onClick={handleConfirmDelete}
          >
            {deleting ? "Deleting..." : "Delete Admin"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4500}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
}
