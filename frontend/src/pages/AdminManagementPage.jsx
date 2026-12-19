import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid2 as Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BadgeIcon from "@mui/icons-material/Badge";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import HistoryIcon from "@mui/icons-material/History";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import LogoutIcon from "@mui/icons-material/Logout";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import RefreshIcon from "@mui/icons-material/Refresh";
import SaveIcon from "@mui/icons-material/Save";
import SecurityIcon from "@mui/icons-material/Security";
import ShieldIcon from "@mui/icons-material/Shield";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { Link as RouterLink } from "react-router-dom";
import {
  createAdminUser,
  deleteAdminUser,
  fetchActivityLogs,
  fetchAdminUsers,
  fetchSecuritySettings,
  revokeAdminSession,
  updateAdminUser,
  updateSecuritySettings,
} from "../api/client";
import { useAuth } from "../context/AuthContext";

const USERNAME_REGEX = /^[A-Za-z0-9_.-]{3,100}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

const saasInputSx = {
  "& .MuiOutlinedInput-root": {
    height: 48,
    borderRadius: "10px",
    bgcolor: "#FFFFFF",
    fontSize: "0.92rem",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
    "& fieldset": {
      borderColor: "#CBD5E1",
      borderWidth: "1px",
    },
    "&:hover fieldset": {
      borderColor: "#94A3B8",
    },
    "&.Mui-focused fieldset": {
      borderColor: "#1D4ED8",
      borderWidth: "1.5px",
    },
    "&.Mui-focused": {
      boxShadow: "0 0 0 3px rgba(29, 78, 216, 0.14)",
    },
    "&.Mui-error.Mui-focused": {
      boxShadow: "0 0 0 3px rgba(220, 38, 38, 0.14)",
    },
  },
  "& .MuiOutlinedInput-input": {
    py: 0,
    px: 1.75,
    height: "48px",
    boxSizing: "border-box",
    "&::placeholder": {
      color: "#94A3B8",
      opacity: 1,
    },
  },
  "& .MuiFormHelperText-root": {
    mx: 0.25,
    mt: 0.6,
    fontSize: "0.75rem",
    lineHeight: 1.35,
  },
};

const ROLE_OPTIONS = [
  {
    value: "MANAGER_ADMIN",
    label: "MANAGER ADMIN",
    description: "Manage candidates, status, resumes & exports",
  },
  {
    value: "STAFF",
    label: "STAFF",
    description: "View candidates, download resumes & update status",
  },
];

function RoleChip({ role }) {
  if (role === "OWNER") {
    return <Chip size="small" color="secondary" icon={<ShieldIcon />} label="OWNER" />;
  }
  if (role === "MANAGER_ADMIN") {
    return <Chip size="small" color="primary" label="MANAGER_ADMIN" />;
  }
  return <Chip size="small" variant="outlined" color="primary" label={role} />;
}

function SummaryCard({ title, value, icon, bg }) {
  return (
    <Card elevation={0} sx={{ borderRadius: 3, border: "1px solid #E2E8F0", height: "100%" }}>
      <CardContent sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", p: 2.5 }}>
        <div>
          <Typography variant="body2" color="text.secondary" fontWeight={500}>
            {title}
          </Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>
            {value}
          </Typography>
        </div>
        <Box
          sx={{
            width: 46,
            height: 46,
            borderRadius: "12px",
            bgcolor: bg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </Box>
      </CardContent>
    </Card>
  );
}

export default function AdminManagementPage() {
  const { admin: currentAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState(0);

  // Users State
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Security Settings State
  const [secForm, setSecForm] = useState({
    owner_mfa_enabled: false,
    enforce_owner_single_session: true,
    session_expire_minutes: 480,
    password_reset_expire_minutes: 30,
  });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Activity Logs State
  const [logs, setLogs] = useState([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logActionFilter, setLogActionFilter] = useState("");
  const [logActorFilter, setLogActorFilter] = useState("");
  const [loadingLogs, setLoadingLogs] = useState(true);

  const [errorMsg, setErrorMsg] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  // Create Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: "",
    email: "",
    full_name: "",
    role: "STAFF",
    password: "",
  });
  const [createErrors, setCreateErrors] = useState({});
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Edit Dialog
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    username: "",
    email: "",
    full_name: "",
    role: "STAFF",
  });
  const [editErrors, setEditErrors] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (message, severity = "success") => {
    setSnackbar({ open: true, message, severity });
  };

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await fetchAdminUsers();
      setUsers(data);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Failed to load accounts.");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const loadSecuritySettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const data = await fetchSecuritySettings();
      setSecForm({
        owner_mfa_enabled: data.owner_mfa_enabled,
        enforce_owner_single_session: data.enforce_owner_single_session,
        session_expire_minutes: data.session_expire_minutes,
        password_reset_expire_minutes: data.password_reset_expire_minutes,
      });
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Failed to load security settings.");
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const params = { limit: 100 };
      if (logActionFilter) params.action = logActionFilter;
      if (logActorFilter.trim()) params.actor_username = logActorFilter.trim();
      const data = await fetchActivityLogs(params);
      setLogs(data.items);
      setLogsTotal(data.total);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || "Failed to load activity logs.");
    } finally {
      setLoadingLogs(false);
    }
  }, [logActionFilter, logActorFilter]);

  useEffect(() => {
    loadUsers();
    loadSecuritySettings();
  }, [loadUsers, loadSecuritySettings]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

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
        full_name: createForm.full_name.trim() || "Staff Member",
        role: createForm.role,
        password: createForm.password,
      });
      setCreateOpen(false);
      setCreateForm({ username: "", email: "", full_name: "", role: "STAFF", password: "" });
      setCreateErrors({});
      showToast("New employee account created successfully.");
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to create account.", "error");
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
      role: user.role === "OWNER" ? "MANAGER_ADMIN" : user.role,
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
      const payload = {
        username: editForm.username.trim(),
        email: editForm.email.trim().toLowerCase(),
        full_name: editForm.full_name.trim(),
      };
      if (editTarget.role !== "OWNER") {
        payload.role = editForm.role;
      }
      await updateAdminUser(editTarget.id, payload);
      setEditTarget(null);
      showToast("User account and role updated successfully.");
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to update account.", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      const updated = await updateAdminUser(user.id, { is_active: !user.is_active });
      showToast(
        `Account '${updated.username}' ${updated.is_active ? "activated" : "deactivated"}.`
      );
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (err) {
      showToast(err.response?.data?.detail || "Could not update status.", "error");
    }
  };

  const handleRevokeSession = async (user) => {
    try {
      const res = await revokeAdminSession(user.id);
      showToast(res.message);
      await loadLogs();
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to revoke session.", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteAdminUser(deleteTarget.id);
      setDeleteTarget(null);
      showToast(res?.message || "Account deleted.");
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to delete account.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveSecuritySettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    try {
      await updateSecuritySettings({
        owner_mfa_enabled: secForm.owner_mfa_enabled,
        enforce_owner_single_session: secForm.enforce_owner_single_session,
        session_expire_minutes: Number(secForm.session_expire_minutes),
        password_reset_expire_minutes: Number(secForm.password_reset_expire_minutes),
      });
      showToast("Security settings saved and applied.");
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (err) {
      showToast(err.response?.data?.detail || "Failed to update security settings.", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const ownerCount = users.filter((u) => u.role === "OWNER").length;
  const managerCount = users.filter((u) => u.role === "MANAGER_ADMIN").length;
  const staffCount = users.filter((u) => u.role === "STAFF").length;

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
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
            Back to Candidate Dashboard
          </Button>
          <Typography variant="h4" color="primary.dark">
            Owner Security &amp; Team Control Center
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Exclusive Owner controls for managing employee accounts, role permissions, MFA, session revocation, and audit logs.
          </Typography>
        </div>

        <Stack direction="row" spacing={1.5}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => {
              loadUsers();
              loadSecuritySettings();
              loadLogs();
            }}
          >
            Refresh All
          </Button>
          <Button
            variant="contained"
            startIcon={<PersonAddIcon />}
            onClick={() => setCreateOpen(true)}
            sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
          >
            Create Employee Account
          </Button>
        </Stack>
      </Stack>

      {errorMsg && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setErrorMsg("")}>
          {errorMsg}
        </Alert>
      )}

      {/* Role Summary Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Total Team Accounts"
            value={users.length}
            bg="#DBEAFE"
            icon={<PeopleIcon color="primary" />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Primary Owner"
            value={ownerCount}
            bg="#EDE9FE"
            icon={<ShieldIcon color="secondary" />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Manager Admins"
            value={managerCount}
            bg="#E0E7FF"
            icon={<AdminPanelSettingsIcon sx={{ color: "#4338CA" }} />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <SummaryCard
            title="Staff Members"
            value={staffCount}
            bg="#DCFCE7"
            icon={<BadgeIcon color="success" />}
          />
        </Grid>
      </Grid>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid #E2E8F0", overflow: "hidden" }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{ borderBottom: "1px solid #E2E8F0", px: 2, bgcolor: "#F8FAFC" }}
        >
          <Tab icon={<PeopleIcon />} iconPosition="start" label="Users & Roles" />
          <Tab icon={<SecurityIcon />} iconPosition="start" label="Security Settings & MFA" />
          <Tab icon={<HistoryIcon />} iconPosition="start" label={`Activity Logs (${logsTotal})`} />
        </Tabs>

        {/* Tab 0: Users & Roles */}
        {activeTab === 0 && (
          <TableContainer>
            <Table sx={{ minWidth: 900 }}>
              <TableHead sx={{ bgcolor: "#F8FAFC" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Username</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Email &amp; Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Active Toggle</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Last Login</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    Owner Controls
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loadingUsers ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                      <CircularProgress size={30} />
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => {
                    const isOwnerRow = user.role === "OWNER" || currentAdmin?.id === user.id;
                    return (
                      <TableRow key={user.id} hover>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Typography variant="body2" fontWeight={700}>
                              {user.username}
                            </Typography>
                            {currentAdmin?.id === user.id && (
                              <Chip label="You" size="small" color="secondary" variant="outlined" />
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{user.email}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {user.full_name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <RoleChip role={user.role} />
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={user.is_active ? "success" : "default"}
                            label={user.is_active ? "Active" : "Deactivated"}
                          />
                        </TableCell>
                        <TableCell>
                          <Tooltip
                            title={
                              isOwnerRow
                                ? "Primary Owner account is protected"
                                : user.is_active
                                ? "Deactivate account"
                                : "Activate account"
                            }
                          >
                            <span>
                              <Switch
                                checked={user.is_active}
                                disabled={isOwnerRow}
                                onChange={() => handleToggleActive(user)}
                                color="primary"
                              />
                            </span>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="text.secondary">
                            {user.last_login_at
                              ? new Date(user.last_login_at).toLocaleString()
                              : "Never"}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <Tooltip title="Edit Details & Role">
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
                                isOwnerRow
                                  ? "Use Logout or Change Password for Owner session"
                                  : "Revoke All Active Sessions"
                              }
                            >
                              <span>
                                <IconButton
                                  size="small"
                                  color="warning"
                                  disabled={isOwnerRow}
                                  onClick={() => handleRevokeSession(user)}
                                >
                                  <LogoutIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip
                              title={
                                isOwnerRow
                                  ? "Primary Owner account cannot be deleted"
                                  : "Delete Account"
                              }
                            >
                              <span>
                                <IconButton
                                  size="small"
                                  color="error"
                                  disabled={isOwnerRow}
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
        )}

        {/* Tab 1: Security Settings & MFA */}
        {activeTab === 1 && (
          <Box sx={{ p: { xs: 2.5, sm: 4 }, maxWidth: 720 }}>
            {loadingSettings ? (
              <CircularProgress />
            ) : (
              <Box component="form" onSubmit={handleSaveSecuritySettings} noValidate>
                <Typography variant="h6" fontWeight={700} gutterBottom>
                  Owner Security Controls
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  Configure Email Multi-Factor Authentication (MFA), single-session Owner lock, and token expiration policies.
                </Typography>

                <Stack spacing={2.5}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={secForm.owner_mfa_enabled}
                          onChange={(e) =>
                            setSecForm((prev) => ({ ...prev, owner_mfa_enabled: e.target.checked }))
                          }
                          color="secondary"
                        />
                      }
                      label={
                        <div>
                          <Typography variant="subtitle2" fontWeight={700}>
                            Require Email Verification Code (MFA) for Owner Login
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Sends a 6-digit single-use verification code to your registered Owner email on each sign-in.
                          </Typography>
                        </div>
                      }
                    />
                  </Paper>

                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={secForm.enforce_owner_single_session}
                          onChange={(e) =>
                            setSecForm((prev) => ({
                              ...prev,
                              enforce_owner_single_session: e.target.checked,
                            }))
                          }
                          color="primary"
                        />
                      }
                      label={
                        <div>
                          <Typography variant="subtitle2" fontWeight={700}>
                            Enforce Single Active Owner Session (Prevent Shared Logins)
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Signing in as Owner from a new browser automatically invalidates any previous Owner session.
                          </Typography>
                        </div>
                      }
                    />
                  </Paper>

                  <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        type="number"
                        label="JWT Session Expiration (Minutes)"
                        inputProps={{ min: 15, max: 1440 }}
                        value={secForm.session_expire_minutes}
                        onChange={(e) =>
                          setSecForm((prev) => ({
                            ...prev,
                            session_expire_minutes: e.target.value,
                          }))
                        }
                        helperText="Allowed range: 15 to 1440 minutes"
                      />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <TextField
                        type="number"
                        label="Password Reset Token Expiry (Minutes)"
                        inputProps={{ min: 5, max: 120 }}
                        value={secForm.password_reset_expire_minutes}
                        onChange={(e) =>
                          setSecForm((prev) => ({
                            ...prev,
                            password_reset_expire_minutes: e.target.value,
                          }))
                        }
                        helperText="Allowed range: 5 to 120 minutes"
                      />
                    </Grid>
                  </Grid>

                  <Box>
                    <Button
                      type="submit"
                      variant="contained"
                      size="large"
                      disabled={savingSettings}
                      startIcon={savingSettings ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                      sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
                    >
                      {savingSettings ? "Saving Settings..." : "Save Security Settings"}
                    </Button>
                  </Box>
                </Stack>
              </Box>
            )}
          </Box>
        )}

        {/* Tab 2: Admin Activity Logs */}
        {activeTab === 2 && (
          <Box>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ p: 2.5, borderBottom: "1px solid #E2E8F0" }}
            >
              <FormControl size="small" sx={{ minWidth: 230 }}>
                <InputLabel>Filter by Action</InputLabel>
                <Select
                  label="Filter by Action"
                  value={logActionFilter}
                  onChange={(e) => setLogActionFilter(e.target.value)}
                >
                  <MenuItem value="">All Actions</MenuItem>
                  <MenuItem value="CREATE_ADMIN">Account Created</MenuItem>
                  <MenuItem value="ACTIVATE_ADMIN">Account Activated</MenuItem>
                  <MenuItem value="DEACTIVATE_ADMIN">Account Deactivated</MenuItem>
                  <MenuItem value="CHANGE_ROLE">Role Changed</MenuItem>
                  <MenuItem value="DELETE_ADMIN">Account Deleted</MenuItem>
                  <MenuItem value="REVOKE_SESSION">Session Revoked</MenuItem>
                  <MenuItem value="UPDATE_SECURITY_SETTINGS">Security Settings Updated</MenuItem>
                  <MenuItem value="OWNER_MFA_LOGIN">Owner MFA Login</MenuItem>
                  <MenuItem value="LOGIN_SUCCESS">Login Success</MenuItem>
                  <MenuItem value="LOGIN_FAILED">Login Failed</MenuItem>
                  <MenuItem value="PASSWORD_CHANGED">Password Changed</MenuItem>
                  <MenuItem value="PASSWORD_RESET">Password Reset</MenuItem>
                  <MenuItem value="CANDIDATE_STATUS_UPDATED">Candidate Status Updated</MenuItem>
                  <MenuItem value="CANDIDATE_DELETED">Candidate Deleted</MenuItem>
                </Select>
              </FormControl>

              <TextField
                size="small"
                label="Search Actor Username"
                placeholder="e.g., ravi, mgr..."
                value={logActorFilter}
                onChange={(e) => setLogActorFilter(e.target.value)}
                sx={{ maxWidth: 280 }}
              />
            </Stack>

            <TableContainer>
              <Table sx={{ minWidth: 900 }}>
                <TableHead sx={{ bgcolor: "#F8FAFC" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Date &amp; Time</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Actor</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Target</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Details</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>IP Address</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {loadingLogs ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                        <CircularProgress size={28} />
                      </TableCell>
                    </TableRow>
                  ) : logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                        No activity logs found for this filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id} hover>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          {new Date(log.created_at).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {log.actor_username}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {log.actor_role}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={
                              log.action.includes("FAILED") || log.action.includes("DELETE")
                                ? "error"
                                : log.action.includes("SECURITY") || log.action.includes("ROLE")
                                ? "secondary"
                                : "primary"
                            }
                            variant="outlined"
                            label={log.action}
                          />
                        </TableCell>
                        <TableCell>{log.target_username || "—"}</TableCell>
                        <TableCell>{log.details}</TableCell>
                        <TableCell sx={{ fontFamily: "monospace", fontSize: "0.8rem" }}>
                          {log.ip_address || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}
      </Paper>

      {/* Create Employee Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        fullWidth
        maxWidth={false}
        slotProps={{
          backdrop: {
            sx: {
              backgroundColor: "rgba(15, 23, 42, 0.45)",
              backdropFilter: "blur(3px)",
            },
          },
        }}
        PaperProps={{
          elevation: 0,
          sx: {
            width: "100%",
            maxWidth: "480px",
            maxHeight: "90vh",
            m: { xs: 2, sm: 3 },
            borderRadius: "16px",
            bgcolor: "#FFFFFF",
            border: "1px solid #E2E8F0",
            boxShadow:
              "0 24px 48px -12px rgba(15, 23, 42, 0.22), 0 8px 20px rgba(29, 78, 216, 0.08)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <Box
          component="form"
          onSubmit={handleCreateSubmit}
          noValidate
          sx={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
          }}
        >
          {/* Fixed Header */}
          <DialogTitle
            sx={{
              px: { xs: 2.5, sm: 3 },
              py: 2,
              background:
                "linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 70%, #F5F3FF 100%)",
              borderBottom: "1px solid #E2E8F0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
              <Box
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: "10px",
                  bgcolor: "#DBEAFE",
                  color: "#1D4ED8",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <PersonAddOutlinedIcon fontSize="small" />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="h6"
                  noWrap
                  sx={{
                    fontWeight: 700,
                    fontSize: "1.08rem",
                    lineHeight: 1.25,
                    color: "#0F172A",
                  }}
                >
                  Create Employee Account
                </Typography>
                <Typography variant="caption" color="#64748B" display="block" noWrap>
                  Assign personal login credentials and role access
                </Typography>
              </Box>
            </Stack>

            <IconButton
              aria-label="close create employee modal"
              onClick={() => !creating && setCreateOpen(false)}
              size="small"
              sx={{
                color: "#64748B",
                borderRadius: "8px",
                "&:hover": { bgcolor: "rgba(15, 23, 42, 0.06)", color: "#0F172A" },
              }}
            >
              <CloseRoundedIcon fontSize="small" />
            </IconButton>
          </DialogTitle>

          {/* Scrollable Body */}
          <DialogContent
            sx={{
              px: { xs: 2.5, sm: 3 },
              py: 2.5,
              overflowY: "auto",
              overflowX: "hidden",
              flex: 1,
              scrollbarWidth: "thin",
              scrollbarColor: "#CBD5E1 transparent",
              "&::-webkit-scrollbar": {
                width: "6px",
              },
              "&::-webkit-scrollbar-track": {
                background: "transparent",
              },
              "&::-webkit-scrollbar-thumb": {
                backgroundColor: "#CBD5E1",
                borderRadius: "999px",
              },
              "&::-webkit-scrollbar-thumb:hover": {
                backgroundColor: "#94A3B8",
              },
            }}
          >
            <Stack spacing={2.25}>
              <Box>
                <Typography
                  component="label"
                  htmlFor="create-employee-username"
                  sx={{
                    display: "block",
                    mb: 0.75,
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#1E293B",
                  }}
                >
                  Username{" "}
                  <Box component="span" sx={{ color: "#DC2626" }}>
                    *
                  </Box>
                </Typography>
                <TextField
                  id="create-employee-username"
                  required
                  hiddenLabel
                  placeholder="e.g., priya.hr"
                  value={createForm.username}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, username: e.target.value }));
                    if (createErrors.username) setCreateErrors((prev) => ({ ...prev, username: "" }));
                  }}
                  error={Boolean(createErrors.username)}
                  helperText={createErrors.username}
                  sx={saasInputSx}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="create-employee-email"
                  sx={{
                    display: "block",
                    mb: 0.75,
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#1E293B",
                  }}
                >
                  Email Address{" "}
                  <Box component="span" sx={{ color: "#DC2626" }}>
                    *
                  </Box>
                </Typography>
                <TextField
                  id="create-employee-email"
                  required
                  hiddenLabel
                  type="email"
                  placeholder="e.g., priya@pharmalaunch.com"
                  value={createForm.email}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, email: e.target.value }));
                    if (createErrors.email) setCreateErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  error={Boolean(createErrors.email)}
                  helperText={createErrors.email}
                  sx={saasInputSx}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="create-employee-fullname"
                  sx={{
                    display: "block",
                    mb: 0.75,
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#1E293B",
                  }}
                >
                  Full Name
                </Typography>
                <TextField
                  id="create-employee-fullname"
                  hiddenLabel
                  placeholder="Employee full name"
                  value={createForm.full_name}
                  onChange={(e) =>
                    setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))
                  }
                  sx={saasInputSx}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="create-employee-role"
                  sx={{
                    display: "block",
                    mb: 0.75,
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#1E293B",
                  }}
                >
                  Assigned Role{" "}
                  <Box component="span" sx={{ color: "#DC2626" }}>
                    *
                  </Box>
                </Typography>
                <FormControl fullWidth required sx={saasInputSx}>
                  <Select
                    id="create-employee-role"
                    value={createForm.role}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, role: e.target.value }))}
                    IconComponent={KeyboardArrowDownRoundedIcon}
                    renderValue={(selected) => {
                      const match = ROLE_OPTIONS.find((opt) => opt.value === selected);
                      return (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                          <Chip
                            size="small"
                            label={match?.label || selected.replace(/_/g, " ")}
                            sx={{
                              height: 22,
                              borderRadius: "6px",
                              bgcolor: "#DBEAFE",
                              color: "#1E40AF",
                              border: "1px solid #BFDBFE",
                              fontWeight: 700,
                              fontSize: "0.7rem",
                              "& .MuiChip-label": { px: 1 },
                            }}
                          />
                          <Typography
                            variant="body2"
                            noWrap
                            sx={{ color: "#475569", fontSize: "0.82rem" }}
                          >
                            {selected === "MANAGER_ADMIN"
                              ? "Recruitment & Export Access"
                              : "Candidate Review Access"}
                          </Typography>
                        </Stack>
                      );
                    }}
                    MenuProps={{
                      PaperProps: {
                        sx: {
                          mt: 0.75,
                          borderRadius: "12px",
                          border: "1px solid #E2E8F0",
                          boxShadow: "0 14px 30px rgba(15, 23, 42, 0.14)",
                          maxWidth: "430px",
                        },
                      },
                    }}
                    sx={{
                      "& .MuiSelect-select": {
                        display: "flex",
                        alignItems: "center",
                        pr: "38px !important",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      },
                      "& .MuiSelect-icon": {
                        color: "#64748B",
                        right: 12,
                      },
                    }}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <MenuItem
                        key={opt.value}
                        value={opt.value}
                        sx={{
                          py: 1.25,
                          px: 1.75,
                          mx: 0.75,
                          my: 0.25,
                          borderRadius: "8px",
                          whiteSpace: "normal",
                          "&:hover": { bgcolor: "#EFF6FF" },
                          "&.Mui-selected": {
                            bgcolor: "#EFF6FF",
                            "&:hover": { bgcolor: "#DBEAFE" },
                          },
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={700} color="#0F172A">
                            {opt.label}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="#64748B"
                            display="block"
                            sx={{ lineHeight: 1.35 }}
                          >
                            {opt.description}
                          </Typography>
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="create-employee-password"
                  sx={{
                    display: "block",
                    mb: 0.75,
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#1E293B",
                  }}
                >
                  Initial Password{" "}
                  <Box component="span" sx={{ color: "#DC2626" }}>
                    *
                  </Box>
                </Typography>
                <TextField
                  id="create-employee-password"
                  required
                  hiddenLabel
                  type={showCreatePassword ? "text" : "password"}
                  placeholder="Enter a strong initial password"
                  value={createForm.password}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, password: e.target.value }));
                    if (createErrors.password) setCreateErrors((prev) => ({ ...prev, password: "" }));
                  }}
                  error={Boolean(createErrors.password)}
                  helperText={
                    createErrors.password ||
                    "Minimum 8 characters with at least 1 letter and 1 number."
                  }
                  sx={saasInputSx}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end" sx={{ mr: -0.5 }}>
                        <IconButton
                          onClick={() => setShowCreatePassword((prev) => !prev)}
                          edge="end"
                          size="small"
                          aria-label="toggle password visibility"
                          sx={{
                            color: "#64748B",
                            borderRadius: "8px",
                            "&:hover": { bgcolor: "#EFF6FF", color: "#1D4ED8" },
                          }}
                        >
                          {showCreatePassword ? (
                            <VisibilityOffOutlinedIcon fontSize="small" />
                          ) : (
                            <VisibilityOutlinedIcon fontSize="small" />
                          )}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
              </Box>
            </Stack>
          </DialogContent>

          {/* Fixed Footer */}
          <DialogActions
            sx={{
              px: { xs: 2.5, sm: 3 },
              py: 2,
              bgcolor: "#F8FAFC",
              borderTop: "1px solid #E2E8F0",
              justifyContent: "flex-end",
              gap: 1.25,
              flexShrink: 0,
            }}
          >
            <Button
              type="button"
              variant="outlined"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
              sx={{
                borderColor: "#CBD5E1",
                color: "#475569",
                bgcolor: "#FFFFFF",
                borderRadius: "10px",
                px: 2.25,
                py: 1,
                fontWeight: 600,
                "&:hover": {
                  borderColor: "#94A3B8",
                  bgcolor: "#F1F5F9",
                },
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={creating}
              sx={{
                bgcolor: "#1D4ED8",
                color: "#FFFFFF",
                borderRadius: "10px",
                px: 2.5,
                py: 1,
                fontWeight: 600,
                boxShadow: "0 4px 12px rgba(29, 78, 216, 0.24)",
                "&:hover": {
                  bgcolor: "#1E40AF",
                  boxShadow: "0 6px 16px rgba(29, 78, 216, 0.3)",
                },
                "&.Mui-disabled": {
                  bgcolor: "#93C5FD",
                  color: "#FFFFFF",
                  boxShadow: "none",
                },
              }}
            >
              {creating ? (
                <Stack direction="row" spacing={1} alignItems="center">
                  <CircularProgress size={16} color="inherit" />
                  <span>Creating...</span>
                </Stack>
              ) : (
                "Create Account"
              )}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={Boolean(editTarget)} onClose={() => setEditTarget(null)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleEditSubmit} noValidate>
          <DialogTitle>
            {editTarget?.role === "OWNER" ? "Edit Owner Details" : "Edit User Account & Role"}
          </DialogTitle>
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
              {editTarget?.role !== "OWNER" && (
                <FormControl fullWidth>
                  <InputLabel>Role</InputLabel>
                  <Select
                    label="Role"
                    value={editForm.role}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value }))}
                  >
                    <MenuItem value="MANAGER_ADMIN">MANAGER_ADMIN</MenuItem>
                    <MenuItem value="STAFF">STAFF</MenuItem>
                  </Select>
                </FormControl>
              )}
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
        <DialogTitle>Confirm Account Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to permanently delete <strong>{deleteTarget?.username}</strong> (
            {deleteTarget?.role})? This action cannot be undone.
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
            {deleting ? "Deleting..." : "Delete Account"}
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
