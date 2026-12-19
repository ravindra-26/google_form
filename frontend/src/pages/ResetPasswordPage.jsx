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
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import brandIcon from "../assets/pharmalaunch-icon.png";
import { resetAdminPassword } from "../api/client";

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";

  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [snackbar, setSnackbar] = useState({ open: false, message: "", severity: "success" });

  const validate = () => {
    const nextErrors = {};
    if (!token.trim()) {
      nextErrors.token = "Reset token is missing or invalid.";
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      nextErrors.newPassword =
        "Password must be at least 8 characters with at least one letter and one number.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Confirm password does not match new password.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await resetAdminPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_new_password: confirmPassword,
      });
      setSuccessMsg(res.message);
      setSnackbar({
        open: true,
        message: "Password reset successfully. All old sessions revoked.",
        severity: "success",
      });
    } catch (err) {
      const detail = err.response?.data?.detail || "Failed to reset password.";
      setErrorMsg(detail);
      setSnackbar({ open: true, message: detail, severity: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 9 } }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, sm: 5 },
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          boxShadow: "0 16px 40px rgba(30, 58, 138, 0.08)",
        }}
      >
        {successMsg ? (
          <Stack spacing={2.5} alignItems="center" textAlign="center">
            <CheckCircleOutlineIcon sx={{ fontSize: 64, color: "success.main" }} />
            <Typography variant="h5" fontWeight={700} color="primary.dark">
              Password Reset Complete
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {successMsg}
            </Typography>
            <Button
              component={RouterLink}
              to="/admin/login"
              variant="contained"
              size="large"
              sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
            >
              Sign In With New Password
            </Button>
          </Stack>
        ) : (
          <>
            <Stack spacing={1.5} alignItems="center" textAlign="center" sx={{ mb: 3 }}>
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: "14px",
                  bgcolor: "#FFFFFF",
                  p: 0.7,
                  border: "1px solid #E2E8F0",
                  boxShadow: "0 6px 16px rgba(29, 78, 216, 0.12)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Box
                  component="img"
                  src={brandIcon}
                  alt="PharmaLaunch Careers Logo"
                  sx={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              </Box>
              <Typography variant="h5" fontWeight={700} color="text.primary">
                Create New Password
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Enter your new password below. This reset link can only be used once.
              </Typography>
            </Stack>

            {errorMsg && (
              <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setErrorMsg("")}>
                {errorMsg}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2.5}>
                {!tokenFromUrl && (
                  <TextField
                    required
                    label="Reset Token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    error={Boolean(errors.token)}
                    helperText={errors.token}
                  />
                )}

                <TextField
                  required
                  label="New Password"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: "" }));
                  }}
                  error={Boolean(errors.newPassword)}
                  helperText={
                    errors.newPassword ||
                    "Minimum 8 characters with at least one letter and one number."
                  }
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="toggle new password visibility"
                          onClick={() => setShowNew((prev) => !prev)}
                          edge="end"
                        >
                          {showNew ? <VisibilityOffIcon /> : <VisibilityIcon />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />

                <TextField
                  required
                  label="Confirm New Password"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors((prev) => ({ ...prev, confirmPassword: "" }));
                    }
                  }}
                  error={Boolean(errors.confirmPassword)}
                  helperText={errors.confirmPassword}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="toggle confirm password visibility"
                          onClick={() => setShowConfirm((prev) => !prev)}
                          edge="end"
                        >
                          {showConfirm ? <VisibilityOffIcon /> : <VisibilityIcon />}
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
                  {submitting ? <CircularProgress size={22} color="inherit" /> : "Reset Password"}
                </Button>

                <Box sx={{ textAlign: "center" }}>
                  <Button component={RouterLink} to="/admin/forgot-password" size="small">
                    Request Another Reset Link
                  </Button>
                </Box>
              </Stack>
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
