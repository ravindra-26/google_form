import { useState } from "react";
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import DashboardIcon from "@mui/icons-material/Dashboard";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import LockResetOutlinedIcon from "@mui/icons-material/LockResetOutlined";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import brandIcon from "../assets/pharmalaunch-icon.png";
import { useAuth } from "../context/AuthContext";

const CONSULTANCY_NAME =
  import.meta.env.VITE_CONSULTANCY_NAME || "PharmaLaunch Careers";

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, isOwner, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountAnchor, setAccountAnchor] = useState(null);

  const handleLogout = async () => {
    setAccountAnchor(null);
    await logout();
    setMobileOpen(false);
    navigate("/admin/login");
  };

  const handleNavigate = (path) => {
    setAccountAnchor(null);
    setMobileOpen(false);
    navigate(path);
  };

  const isAdminRoute = location.pathname.startsWith("/admin");
  const displayName = admin?.full_name || admin?.username || "Admin";
  const formattedRole = (admin?.role || "ADMIN").replace(/_/g, " ");
  const avatarInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          background: "linear-gradient(90deg, #1E3A8A 0%, #1D4ED8 55%, #6D28D9 100%)",
          borderBottom: "1px solid rgba(255,255,255,0.16)",
          boxShadow: "0 4px 20px rgba(30, 58, 138, 0.18)",
        }}
      >
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ minHeight: { xs: 70, sm: 78 }, justifyContent: "space-between" }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.75,
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <Box
                sx={{
                  width: { xs: 44, sm: 50 },
                  height: { xs: 44, sm: 50 },
                  borderRadius: "12px",
                  bgcolor: "#FFFFFF",
                  p: 0.5,
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.18)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  overflow: "hidden",
                }}
              >
                <Box
                  component="img"
                  src={brandIcon}
                  alt={`${CONSULTANCY_NAME} Logo`}
                  sx={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </Box>
              <Box>
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    lineHeight: 1.15,
                    letterSpacing: "-0.02em",
                    fontSize: { xs: "1.08rem", sm: "1.3rem" },
                    color: "#FFFFFF",
                  }}
                >
                  {CONSULTANCY_NAME}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "rgba(255,255,255,0.86)",
                    fontWeight: 500,
                    letterSpacing: "0.02em",
                    display: "block",
                    mt: 0.2,
                  }}
                >
                  Pharmaceutical & Life Sciences Recruitment Portal
                </Typography>
              </Box>
            </Box>

            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ display: { xs: "none", md: "flex" } }}>
              <Button
                component={RouterLink}
                to="/"
                startIcon={<AssignmentIndIcon />}
                sx={{
                  color: "#FFFFFF",
                  bgcolor: !isAdminRoute ? "rgba(255,255,255,0.18)" : "transparent",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                }}
              >
                Candidate Registration
              </Button>

              {isAuthenticated ? (
                <>
                  <Button
                    component={RouterLink}
                    to="/admin/dashboard"
                    startIcon={<DashboardIcon />}
                    sx={{
                      color: "#FFFFFF",
                      bgcolor: location.pathname === "/admin/dashboard" ? "rgba(255,255,255,0.18)" : "transparent",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                    }}
                  >
                    Dashboard
                  </Button>

                  {isOwner && (
                    <Button
                      component={RouterLink}
                      to="/admin/users"
                      startIcon={<ManageAccountsOutlinedIcon />}
                      sx={{
                        color: "#FFFFFF",
                        bgcolor:
                          location.pathname === "/admin/users" ||
                          location.pathname === "/owner/dashboard"
                            ? "rgba(255,255,255,0.18)"
                            : "transparent",
                        "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
                      }}
                    >
                      Owner Dashboard
                    </Button>
                  )}

                  <Button
                    onClick={(e) => setAccountAnchor(e.currentTarget)}
                    endIcon={
                      <KeyboardArrowDownIcon
                        sx={{
                          transition: "transform 0.2s ease",
                          transform: Boolean(accountAnchor) ? "rotate(180deg)" : "rotate(0deg)",
                        }}
                      />
                    }
                    sx={{
                      color: "#FFFFFF",
                      border: "1px solid rgba(255,255,255,0.36)",
                      borderRadius: "999px",
                      pl: 0.75,
                      pr: 1.75,
                      py: 0.65,
                      bgcolor:
                        location.pathname === "/admin/profile" ||
                        location.pathname === "/admin/change-password"
                          ? "rgba(255,255,255,0.2)"
                          : "rgba(255,255,255,0.1)",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.22)" },
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 28,
                        height: 28,
                        mr: 1,
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        bgcolor: "#FFFFFF",
                        color: "#1E3A8A",
                      }}
                    >
                      {avatarInitials || "A"}
                    </Avatar>
                    <Typography variant="body2" fontWeight={600} sx={{ color: "#FFFFFF" }}>
                      {admin?.username || "Admin"}
                    </Typography>
                  </Button>

                  <Menu
                    anchorEl={accountAnchor}
                    open={Boolean(accountAnchor)}
                    onClose={() => setAccountAnchor(null)}
                    transformOrigin={{ horizontal: "right", vertical: "top" }}
                    anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
                    slotProps={{
                      paper: {
                        elevation: 0,
                        sx: {
                          mt: 1.25,
                          width: { xs: 280, sm: 308 },
                          maxWidth: "calc(100vw - 24px)",
                          borderRadius: "14px",
                          bgcolor: "#FFFFFF",
                          border: "1px solid #E2E8F0",
                          boxShadow:
                            "0 18px 40px -10px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(29, 78, 216, 0.06)",
                          overflow: "hidden",
                        },
                      },
                    }}
                    MenuListProps={{ sx: { p: 0 } }}
                  >
                    {/* Subtle light-blue gradient SaaS user header */}
                    <Box
                      sx={{
                        px: 2.25,
                        py: 2,
                        background:
                          "linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 65%, #F5F3FF 100%)",
                        borderBottom: "1px solid #E2E8F0",
                      }}
                    >
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar
                          sx={{
                            width: 44,
                            height: 44,
                            flexShrink: 0,
                            fontSize: "0.95rem",
                            fontWeight: 700,
                            color: "#FFFFFF",
                            background: "linear-gradient(135deg, #1D4ED8 0%, #6D28D9 100%)",
                            border: "2px solid #FFFFFF",
                            boxShadow: "0 4px 12px rgba(29, 78, 216, 0.22)",
                          }}
                        >
                          {avatarInitials || "A"}
                        </Avatar>

                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography
                            variant="subtitle2"
                            noWrap
                            title={displayName}
                            sx={{
                              fontWeight: 700,
                              fontSize: "0.94rem",
                              lineHeight: 1.3,
                              color: "#0F172A",
                            }}
                          >
                            {displayName}
                          </Typography>

                          <Typography
                            variant="caption"
                            noWrap
                            title={admin?.email || ""}
                            sx={{
                              display: "block",
                              fontSize: "0.77rem",
                              color: "#64748B",
                              lineHeight: 1.35,
                              mt: 0.15,
                            }}
                          >
                            {admin?.email}
                          </Typography>

                          <Chip
                            size="small"
                            label={formattedRole}
                            sx={{
                              mt: 0.9,
                              height: 21,
                              borderRadius: "6px",
                              bgcolor: "#DBEAFE",
                              color: "#1E40AF",
                              border: "1px solid #BFDBFE",
                              fontWeight: 700,
                              fontSize: "0.66rem",
                              letterSpacing: "0.04em",
                              "& .MuiChip-label": { px: 1 },
                            }}
                          />
                        </Box>
                      </Stack>
                    </Box>

                    {/* Navigation Items */}
                    <Box sx={{ p: 1 }}>
                      <MenuItem
                        onClick={() => handleNavigate("/admin/profile")}
                        selected={location.pathname === "/admin/profile"}
                        sx={{
                          borderRadius: "10px",
                          px: 1.5,
                          py: 1.05,
                          mb: 0.5,
                          gap: 1.5,
                          transition: "background-color 0.15s ease, transform 0.15s ease",
                          "&:hover": { bgcolor: "#EFF6FF" },
                          "&.Mui-selected": {
                            bgcolor: "#EFF6FF",
                            "&:hover": { bgcolor: "#DBEAFE" },
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            borderRadius: "8px",
                            bgcolor: "#EFF6FF",
                            color: "#1D4ED8",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <AccountCircleOutlinedIcon fontSize="small" />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={600} color="#0F172A">
                            Admin Profile
                          </Typography>
                          <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                            Account &amp; email settings
                          </Typography>
                        </Box>
                      </MenuItem>

                      <MenuItem
                        onClick={() => handleNavigate("/admin/change-password")}
                        selected={location.pathname === "/admin/change-password"}
                        sx={{
                          borderRadius: "10px",
                          px: 1.5,
                          py: 1.05,
                          mb: isOwner ? 0.5 : 0,
                          gap: 1.5,
                          transition: "background-color 0.15s ease, transform 0.15s ease",
                          "&:hover": { bgcolor: "#F5F3FF" },
                          "&.Mui-selected": {
                            bgcolor: "#F5F3FF",
                            "&:hover": { bgcolor: "#EDE9FE" },
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            borderRadius: "8px",
                            bgcolor: "#F5F3FF",
                            color: "#6D28D9",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <LockResetOutlinedIcon fontSize="small" />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={600} color="#0F172A">
                            Change Password
                          </Typography>
                          <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                            Update security credentials
                          </Typography>
                        </Box>
                      </MenuItem>

                      {isOwner && (
                        <MenuItem
                          onClick={() => handleNavigate("/admin/users")}
                          selected={
                            location.pathname === "/admin/users" ||
                            location.pathname === "/owner/dashboard"
                          }
                          sx={{
                            borderRadius: "10px",
                            px: 1.5,
                            py: 1.05,
                            gap: 1.5,
                            transition: "background-color 0.15s ease, transform 0.15s ease",
                            "&:hover": { bgcolor: "#EFF6FF" },
                            "&.Mui-selected": {
                              bgcolor: "#EFF6FF",
                              "&:hover": { bgcolor: "#DBEAFE" },
                            },
                          }}
                        >
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: "8px",
                              bgcolor: "#EFF6FF",
                              color: "#1D4ED8",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <ManageAccountsOutlinedIcon fontSize="small" />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={600} color="#0F172A">
                              Owner Dashboard
                            </Typography>
                            <Typography variant="caption" color="#64748B" display="block" lineHeight={1.2}>
                              Team roles, MFA &amp; logs
                            </Typography>
                          </Box>
                        </MenuItem>
                      )}

                      <Divider sx={{ my: 0.75, borderColor: "#F1F5F9" }} />

                      <MenuItem
                        onClick={handleLogout}
                        sx={{
                          borderRadius: "10px",
                          px: 1.5,
                          py: 1.05,
                          gap: 1.5,
                          color: "#DC2626",
                          transition: "background-color 0.15s ease",
                          "&:hover": {
                            bgcolor: "#FEF2F2",
                            color: "#B91C1C",
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            borderRadius: "8px",
                            bgcolor: "#FEF2F2",
                            color: "#DC2626",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <LogoutRoundedIcon fontSize="small" />
                        </Box>
                        <Typography variant="body2" fontWeight={600}>
                          Logout
                        </Typography>
                      </MenuItem>
                    </Box>
                  </Menu>
                </>
              ) : (
                <Button
                  component={RouterLink}
                  to="/admin/login"
                  variant="outlined"
                  startIcon={<AdminPanelSettingsIcon />}
                  sx={{
                    color: "#FFFFFF",
                    borderColor: "rgba(255,255,255,0.45)",
                    bgcolor: isAdminRoute ? "rgba(255,255,255,0.18)" : "transparent",
                    "&:hover": { borderColor: "#FFFFFF", bgcolor: "rgba(255,255,255,0.16)" },
                  }}
                >
                  Admin Login
                </Button>
              )}
            </Stack>

            <IconButton
              color="inherit"
              aria-label="open navigation menu"
              onClick={() => setMobileOpen(true)}
              sx={{ display: { xs: "inline-flex", md: "none" } }}
            >
              <MenuIcon />
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer anchor="right" open={mobileOpen} onClose={() => setMobileOpen(false)}>
        <Box sx={{ width: 270, p: 2 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5, px: 1 }}>
            <Box
              component="img"
              src={brandIcon}
              alt={CONSULTANCY_NAME}
              sx={{ width: 32, height: 32, borderRadius: "8px", objectFit: "contain" }}
            />
            <Typography variant="subtitle1" fontWeight={700} color="primary.dark">
              {CONSULTANCY_NAME}
            </Typography>
          </Stack>
          <List>
            <ListItemButton component={RouterLink} to="/" onClick={() => setMobileOpen(false)}>
              <ListItemIcon><AssignmentIndIcon color="primary" /></ListItemIcon>
              <ListItemText primary="Candidate Registration" />
            </ListItemButton>
            {isAuthenticated ? (
              <>
                <Box
                  sx={{
                    mx: 1,
                    mb: 1.5,
                    p: 1.5,
                    borderRadius: "12px",
                    background:
                      "linear-gradient(135deg, #F8FAFF 0%, #EFF6FF 65%, #F5F3FF 100%)",
                    border: "1px solid #E2E8F0",
                  }}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Avatar
                      sx={{
                        width: 38,
                        height: 38,
                        fontSize: "0.85rem",
                        fontWeight: 700,
                        color: "#FFFFFF",
                        background: "linear-gradient(135deg, #1D4ED8 0%, #6D28D9 100%)",
                      }}
                    >
                      {avatarInitials || "A"}
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" fontWeight={700} noWrap color="#0F172A">
                        {displayName}
                      </Typography>
                      <Typography variant="caption" color="#64748B" noWrap display="block">
                        {admin?.email}
                      </Typography>
                      <Chip
                        size="small"
                        label={formattedRole}
                        sx={{
                          mt: 0.6,
                          height: 19,
                          borderRadius: "5px",
                          bgcolor: "#DBEAFE",
                          color: "#1E40AF",
                          border: "1px solid #BFDBFE",
                          fontWeight: 700,
                          fontSize: "0.62rem",
                        }}
                      />
                    </Box>
                  </Stack>
                </Box>
                <ListItemButton onClick={() => handleNavigate("/admin/dashboard")}>
                  <ListItemIcon><DashboardIcon color="primary" /></ListItemIcon>
                  <ListItemText primary="Admin Dashboard" />
                </ListItemButton>
                <ListItemButton onClick={() => handleNavigate("/admin/profile")}>
                  <ListItemIcon><AccountCircleOutlinedIcon color="primary" /></ListItemIcon>
                  <ListItemText primary="Admin Profile" />
                </ListItemButton>
                <ListItemButton onClick={() => handleNavigate("/admin/change-password")}>
                  <ListItemIcon><LockResetOutlinedIcon color="secondary" /></ListItemIcon>
                  <ListItemText primary="Change Password" />
                </ListItemButton>
                {isOwner && (
                  <ListItemButton onClick={() => handleNavigate("/admin/users")}>
                    <ListItemIcon><ManageAccountsOutlinedIcon color="secondary" /></ListItemIcon>
                    <ListItemText primary="Owner Dashboard" />
                  </ListItemButton>
                )}
                <Divider sx={{ my: 1 }} />
                <ListItemButton
                  onClick={handleLogout}
                  sx={{
                    borderRadius: "10px",
                    color: "#DC2626",
                    "&:hover": { bgcolor: "#FEF2F2" },
                  }}
                >
                  <ListItemIcon><LogoutRoundedIcon sx={{ color: "#DC2626" }} /></ListItemIcon>
                  <ListItemText primary="Logout" />
                </ListItemButton>
              </>
            ) : (
              <ListItemButton component={RouterLink} to="/admin/login" onClick={() => setMobileOpen(false)}>
                <ListItemIcon><AdminPanelSettingsIcon color="secondary" /></ListItemIcon>
                <ListItemText primary="Admin Login" />
              </ListItemButton>
            )}
          </List>
        </Box>
      </Drawer>
    </>
  );
}
