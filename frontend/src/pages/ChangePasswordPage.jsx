import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  InputAdornment,
  Paper,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LockResetIcon from "@mui/icons-material/LockReset";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Link as RouterLink } from "react-router-dom";
import { changeAdminPassword } from "../api/client";
import { useAuth } from "../context/AuthContext";

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

export default function ChangePasswordPage() {
  const { updateToken } = useAuth();
  const [form, setForm] = useState({
    current_password: "",
    new_password: "",
    confirm_new_password: "",
  });
  const [show, setShow] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  const toggleShow = (key) => {
    setShow((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.current_password) {
      nextErrors.current_password = "Current password is required.";
    }
    if (!PASSWORD_REGEX.test(form.new_password)) {
      nextErrors.new_password =
        "New password must be at least 8 characters and include at least 1 letter and 1 number.";
    } else if (form.new_password === form.current_password) {
      nextErrors.new_password = "New password must be different from your current password.";
    }
    if (form.confirm_new_password !== form.new_password) {
      nextErrors.confirm_new_password = "Confirm password does not match new password.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await changeAdminPassword(form);
      if (res.access_token) {
        updateToken(res.access_token);
      }
      setSuccessMsg(res.message);
      setForm({
        current_password: "",
        new_password: "",
        confirm_new_password: "",
      });
      setSnackbar({
        open: true,
        message: "Password changed securely and older sessions revoked.",
        severity: "success",
      });
    } catch (err) {
      const detail = err.response?.data?.detail || "Failed to change password.";
      setErrorMsg(detail);
      setSnackbar({ open: true, message: detail, severity: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Button
        component={RouterLink}
        to="/admin/dashboard"
        startIcon={<ArrowBackIcon />}
        size="small"
        sx={{ mb: 1, pl: 0 }}
      >
        Back to Dashboard
      </Button>

      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
        }}
      >
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: "14px",
              background: "linear-gradient(135deg, #1D4ED8 0%, #6D28D9 100%)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LockResetIcon />
          </Box>
          <div>
            <Typography variant="h5" color="primary.dark" fontWeight={700}>
              Change Password
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Update your account password with Argon2 encryption and revoke other sessions.
            </Typography>
          </div>
        </Stack>

        {errorMsg && (
          <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setErrorMsg("")}>
            {errorMsg}
          </Alert>
        )}
        {successMsg && (
          <Alert severity="success" sx={{ mb: 2.5 }} onClose={() => setSuccessMsg("")}>
            {successMsg}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <Stack spacing={2.5}>
            <TextField
              required
              label="Current Password"
              type={show.current ? "text" : "password"}
              value={form.current_password}
              onChange={handleChange("current_password")}
              error={Boolean(errors.current_password)}
              helperText={errors.current_password}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle current password visibility"
                      onClick={() => toggleShow("current")}
                      edge="end"
                    >
                      {show.current ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              required
              label="New Password"
              type={show.next ? "text" : "password"}
              value={form.new_password}
              onChange={handleChange("new_password")}
              error={Boolean(errors.new_password)}
              helperText={
                errors.new_password ||
                "Minimum 8 characters with at least one letter and one number."
              }
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle new password visibility"
                      onClick={() => toggleShow("next")}
                      edge="end"
                    >
                      {show.next ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              required
              label="Confirm New Password"
              type={show.confirm ? "text" : "password"}
              value={form.confirm_new_password}
              onChange={handleChange("confirm_new_password")}
              error={Boolean(errors.confirm_new_password)}
              helperText={errors.confirm_new_password}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle confirm password visibility"
                      onClick={() => toggleShow("confirm")}
                      edge="end"
                    >
                      {show.confirm ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
              sx={{
                py: 1.3,
                background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)",
              }}
            >
              {submitting ? <CircularProgress size={22} color="inherit" /> : "Update Password"}
            </Button>
          </Stack>
        </Box>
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
