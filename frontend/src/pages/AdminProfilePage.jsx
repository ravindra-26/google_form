import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Grid2 as Grid,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LockResetIcon from "@mui/icons-material/LockReset";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import SaveIcon from "@mui/icons-material/Save";
import { Link as RouterLink } from "react-router-dom";
import { fetchAdminProfile, updateAdminProfile } from "../api/client";
import { useAuth } from "../context/AuthContext";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[A-Za-z0-9_.-]{3,100}$/;

export default function AdminProfilePage() {
  const { admin, isOwner, updateAdminState } = useAuth();
  const [profile, setProfile] = useState(admin);
  const [form, setForm] = useState({
    username: admin?.username || "",
    email: admin?.email || "",
    full_name: admin?.full_name || "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const data = await fetchAdminProfile();
        if (!active) return;
        setProfile(data);
        setForm({
          username: data.username,
          email: data.email,
          full_name: data.full_name || "",
        });
        updateAdminState(data);
      } catch (err) {
        if (!active) return;
        setErrorMsg(err.response?.data?.detail || "Failed to load admin profile.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const nextErrors = {};
    if (!USERNAME_REGEX.test(form.username.trim())) {
      nextErrors.username =
        "Username must be 3-100 characters (letters, numbers, '.', '_', or '-').";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (form.full_name.trim() && form.full_name.trim().length < 2) {
      nextErrors.full_name = "Full name must be at least 2 characters.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg("");
    if (!validate()) return;

    setSaving(true);
    try {
      const updated = await updateAdminProfile({
        username: form.username.trim(),
        email: form.email.trim().toLowerCase(),
        full_name: form.full_name.trim() || undefined,
      });
      setProfile(updated);
      updateAdminState(updated);
      setSnackbar({
        open: true,
        message: "Admin profile updated successfully.",
        severity: "success",
      });
    } catch (err) {
      const detail = err.response?.data?.detail || "Could not update admin profile.";
      setErrorMsg(detail);
      setSnackbar({ open: true, message: detail, severity: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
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
            Admin Profile
          </Typography>
          <Typography variant="body2" color="text.secondary">
            View and update your administrator username and registered email address.
          </Typography>
        </div>

        <Stack direction="row" spacing={1}>
          <Button
            component={RouterLink}
            to="/admin/change-password"
            variant="outlined"
            color="secondary"
            startIcon={<LockResetIcon />}
          >
            Change Password
          </Button>
          {isOwner && (
            <Button
              component={RouterLink}
              to="/admin/users"
              variant="outlined"
              startIcon={<ManageAccountsIcon />}
            >
              Owner Dashboard
            </Button>
          )}
        </Stack>
      </Stack>

      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.05)",
        }}
      >
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              alignItems={{ xs: "flex-start", sm: "center" }}
              justifyContent="space-between"
              sx={{ mb: 3 }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: "16px",
                    background: "linear-gradient(135deg, #1D4ED8 0%, #6D28D9 100%)",
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AccountCircleIcon fontSize="large" />
                </Box>
                <div>
                  <Typography variant="h6" fontWeight={700}>
                    {profile?.username}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {profile?.email}
                  </Typography>
                </div>
              </Stack>

              <Stack direction="row" spacing={1}>
                <Chip label={`Role: ${profile?.role || "admin"}`} color="primary" size="small" />
                <Chip
                  label={profile?.is_active ? "Active" : "Inactive"}
                  color={profile?.is_active ? "success" : "default"}
                  size="small"
                />
              </Stack>
            </Stack>

            <Divider sx={{ mb: 3 }} />

            {errorMsg && (
              <Alert severity="error" sx={{ mb: 3 }} onClose={() => setErrorMsg("")}>
                {errorMsg}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    required
                    label="Username"
                    value={form.username}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, username: e.target.value }));
                      if (errors.username) setErrors((prev) => ({ ...prev, username: "" }));
                    }}
                    error={Boolean(errors.username)}
                    helperText={errors.username}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    required
                    label="Registered Email Address"
                    type="email"
                    value={form.email}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, email: e.target.value }));
                      if (errors.email) setErrors((prev) => ({ ...prev, email: "" }));
                    }}
                    error={Boolean(errors.email)}
                    helperText={errors.email}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Full Name"
                    value={form.full_name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, full_name: e.target.value }));
                      if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: "" }));
                    }}
                    error={Boolean(errors.full_name)}
                    helperText={errors.full_name}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Account Created"
                    value={
                      profile?.created_at
                        ? new Date(profile.created_at).toLocaleString()
                        : "—"
                    }
                    disabled
                  />
                </Grid>
              </Grid>

              <Box sx={{ mt: 3.5, display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={saving}
                  startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                  sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
                >
                  {saving ? "Saving..." : "Save Profile Changes"}
                </Button>
              </Box>
            </Box>
          </>
        )}
      </Paper>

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
