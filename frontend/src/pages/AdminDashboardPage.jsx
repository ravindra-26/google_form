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
  FormControl,
  Grid2 as Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import ClearAllIcon from "@mui/icons-material/ClearAll";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import LockResetIcon from "@mui/icons-material/LockReset";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import PeopleIcon from "@mui/icons-material/People";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WorkHistoryIcon from "@mui/icons-material/WorkHistory";
import { Link as RouterLink } from "react-router-dom";
import {
  deleteCandidate,
  downloadCandidateResume,
  exportCandidatesFile,
  fetchCandidates,
  fetchDashboardStats,
} from "../api/client";
import CandidateDetailDialog from "../components/CandidateDetailDialog";
import { PASSED_OUT_YEARS, QUALIFICATION_OPTIONS } from "../components/CandidateForm";
import { useAuth } from "../context/AuthContext";

function StatCard({ title, value, icon, accentColor }) {
  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: 3,
        border: "1px solid #E2E8F0",
        height: "100%",
      }}
    >
      <CardContent sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", p: 2.5 }}>
        <div>
          <Typography variant="body2" color="text.secondary" fontWeight={500}>
            {title}
          </Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, color: "#0F172A" }}>
            {value}
          </Typography>
        </div>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: "14px",
            bgcolor: accentColor,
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

const INITIAL_FILTERS = {
  search: "",
  qualification: "",
  passed_out_year: "",
  experience_level: "",
  interested_job_role: "",
  preferred_job_location: "",
};

export default function AdminDashboardPage() {
  const { admin, isOwner, isManagerOrOwner } = useAuth();

  const [stats, setStats] = useState({
    total_candidates: 0,
    fresher_count: 0,
    experienced_count: 0,
    sheets_synced_count: 0,
  });
  const [candidates, setCandidates] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(15);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [dialogEditMode, setDialogEditMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const buildQueryParams = useCallback(
    (activeFilters, activePage, activeRowsPerPage) => {
      const params = {
        page: activePage + 1,
        page_size: activeRowsPerPage,
      };
      if (activeFilters.search.trim()) params.search = activeFilters.search.trim();
      if (activeFilters.qualification) params.qualification = activeFilters.qualification;
      if (activeFilters.passed_out_year) params.passed_out_year = activeFilters.passed_out_year;
      if (activeFilters.experience_level) params.experience_level = activeFilters.experience_level;
      if (activeFilters.interested_job_role.trim()) {
        params.interested_job_role = activeFilters.interested_job_role.trim();
      }
      if (activeFilters.preferred_job_location.trim()) {
        params.preferred_job_location = activeFilters.preferred_job_location.trim();
      }
      return params;
    },
    []
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const queryParams = buildQueryParams(filters, page, rowsPerPage);
      const [statsRes, listRes] = await Promise.all([
        fetchDashboardStats(),
        fetchCandidates(queryParams),
      ]);
      setStats(statsRes);
      setCandidates(listRes.items);
      setTotal(listRes.total);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load candidates from the database.");
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, filters, page, rowsPerPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleFilterChange = (field) => (event) => {
    setFilters((prev) => ({ ...prev, [field]: event.target.value }));
    setPage(0);
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(0);
  };

  const handleExport = async (format) => {
    setExporting(true);
    setError("");
    try {
      const exportParams = buildQueryParams(filters, 0, rowsPerPage);
      delete exportParams.page;
      delete exportParams.page_size;
      await exportCandidatesFile(format, exportParams);
    } catch {
      setError(`Failed to export candidates as ${format.toUpperCase()}.`);
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await deleteCandidate(deleteTarget.id);
      setFeedback(`Deleted candidate record for ${deleteTarget.full_name}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to delete candidate.");
    } finally {
      setDeleting(false);
    }
  };

  const handleResumeDownload = async (candidate) => {
    try {
      await downloadCandidateResume(
        candidate.id,
        candidate.resume?.original_filename || `${candidate.full_name}_resume.pdf`
      );
    } catch {
      setError("Failed to download candidate resume.");
    }
  };

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Page Title & Export Actions */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "center" }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <div>
          <Typography variant="h4" color="primary.dark">
            Admin Recruitment Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Welcome back, <strong>{admin?.full_name || admin?.username}</strong> ({admin?.role}). Manage registered pharmaceutical candidates and recruitment workflows.
          </Typography>
        </div>

        <Stack direction="row" spacing={1.25} flexWrap="wrap" gap={1}>
          <Button
            component={RouterLink}
            to="/admin/profile"
            variant="outlined"
            size="small"
            startIcon={<AccountCircleIcon />}
          >
            Admin Profile
          </Button>
          <Button
            component={RouterLink}
            to="/admin/change-password"
            variant="outlined"
            size="small"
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
              size="small"
              startIcon={<ManageAccountsIcon />}
            >
              Owner Dashboard
            </Button>
          )}
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadData}
            disabled={loading}
          >
            Refresh
          </Button>
          {isManagerOrOwner && (
            <>
              <Button
                variant="outlined"
                color="secondary"
                startIcon={<FileDownloadIcon />}
                disabled={exporting || total === 0}
                onClick={() => handleExport("csv")}
              >
                Export CSV
              </Button>
              <Button
                variant="contained"
                startIcon={<FileDownloadIcon />}
                disabled={exporting || total === 0}
                onClick={() => handleExport("xlsx")}
                sx={{ background: "linear-gradient(90deg, #1D4ED8 0%, #6D28D9 100%)" }}
              >
                Export Excel (.xlsx)
              </Button>
            </>
          )}
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {feedback && (
        <Alert severity="success" sx={{ mb: 2.5 }} onClose={() => setFeedback("")}>
          {feedback}
        </Alert>
      )}

      {/* KPI Summary Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Total Registered Candidates"
            value={stats.total_candidates}
            accentColor="#DBEAFE"
            icon={<PeopleIcon color="primary" />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Freshers"
            value={stats.fresher_count}
            accentColor="#EDE9FE"
            icon={<SchoolIcon color="secondary" />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Experienced Professionals"
            value={stats.experienced_count}
            accentColor="#E0E7FF"
            icon={<WorkHistoryIcon sx={{ color: "#4338CA" }} />}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard
            title="Synced to Google Sheets"
            value={stats.sheets_synced_count}
            accentColor="#DCFCE7"
            icon={<CloudDoneIcon color="success" />}
          />
        </Grid>
      </Grid>

      {/* Search & Multi-Filter Bar */}
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          mb: 3,
          borderRadius: 3,
          border: "1px solid #E2E8F0",
        }}
      >
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              size="small"
              label="Search Name or Mobile Number"
              placeholder="Type name or 10-digit mobile..."
              value={filters.search}
              onChange={handleFilterChange("search")}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Qualification</InputLabel>
              <Select
                label="Qualification"
                value={filters.qualification}
                onChange={handleFilterChange("qualification")}
              >
                <MenuItem value="">All</MenuItem>
                {QUALIFICATION_OPTIONS.filter((q) => q !== "Other").map((q) => (
                  <MenuItem key={q} value={q}>
                    {q}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Passed Out Year</InputLabel>
              <Select
                label="Passed Out Year"
                value={filters.passed_out_year}
                onChange={handleFilterChange("passed_out_year")}
              >
                <MenuItem value="">All</MenuItem>
                {PASSED_OUT_YEARS.map((y) => (
                  <MenuItem key={y} value={y}>
                    {y}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Experience</InputLabel>
              <Select
                label="Experience"
                value={filters.experience_level}
                onChange={handleFilterChange("experience_level")}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="Fresher">Fresher</MenuItem>
                <MenuItem value="Experienced">Experienced</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 2 }}>
            <Button
              fullWidth
              variant="text"
              color="secondary"
              startIcon={<ClearAllIcon />}
              onClick={handleClearFilters}
            >
              Clear Filters
            </Button>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              size="small"
              label="Filter by Job Role"
              placeholder="e.g., QC, QA, Regulatory..."
              value={filters.interested_job_role}
              onChange={handleFilterChange("interested_job_role")}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              size="small"
              label="Filter by Preferred Location"
              placeholder="e.g., Hyderabad, Bengaluru..."
              value={filters.preferred_job_location}
              onChange={handleFilterChange("preferred_job_location")}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* Candidates Table */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: "1px solid #E2E8F0",
          overflow: "hidden",
        }}
      >
        <TableContainer>
          <Table sx={{ minWidth: 1050 }}>
            <TableHead sx={{ bgcolor: "#F8FAFC" }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Candidate</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Contact</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Qualification</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Experience</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Role & Location</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status &amp; Sync</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Loading candidate records...
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : candidates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      No candidates found
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Try adjusting your search or filter criteria.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                candidates.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>
                        {row.full_name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.current_location}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.mobile_number}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.email}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {row.qualification} ({row.passed_out_year})
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {row.specialization} • {row.percentage}%
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={row.experience_level === "Fresher" ? "primary" : "secondary"}
                        variant="outlined"
                        label={`${row.experience_level} (${row.total_experience})`}
                      />
                      {row.previous_employments?.length > 0 && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          {row.previous_employments.length}{" "}
                          {row.previous_employments.length === 1 ? "company" : "companies"} (
                          {row.previous_employments[0].company_name})
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {row.interested_job_role}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Pref: {row.preferred_job_location} • {row.expected_salary}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack direction="column" spacing={0.5} alignItems="flex-start">
                        <Chip
                          size="small"
                          color={
                            row.application_status === "Selected"
                              ? "success"
                              : row.application_status === "Rejected"
                              ? "error"
                              : row.application_status === "Shortlisted" ||
                                row.application_status === "Interview Scheduled"
                              ? "secondary"
                              : "primary"
                          }
                          variant="outlined"
                          label={row.application_status || "New"}
                        />
                        <Chip
                          size="small"
                          color={row.sheets_synced ? "success" : "default"}
                          label={row.sheets_synced ? "Sheets Synced" : "Sheets Pending"}
                        />
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Download Resume (PDF)">
                          <span>
                            <IconButton
                              size="small"
                              color="primary"
                              disabled={!row.resume}
                              onClick={() => handleResumeDownload(row)}
                            >
                              <DownloadIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="View Details & Update Status">
                          <IconButton
                            size="small"
                            color="info"
                            onClick={() => {
                              setDialogEditMode(false);
                              setSelectedCandidate(row);
                            }}
                          >
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {isManagerOrOwner && (
                          <>
                            <Tooltip title="Edit Candidate">
                              <IconButton
                                size="small"
                                color="secondary"
                                onClick={() => {
                                  setDialogEditMode(true);
                                  setSelectedCandidate(row);
                                }}
                              >
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete Record">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => setDeleteTarget(row)}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 15, 25, 50]}
        />
      </Paper>

      {/* View / Edit Modal */}
      <CandidateDetailDialog
        open={Boolean(selectedCandidate)}
        candidate={selectedCandidate}
        initialEditMode={dialogEditMode}
        onClose={() => setSelectedCandidate(null)}
        onUpdated={(updated) => {
          setSelectedCandidate(updated);
          setFeedback(`Updated profile for ${updated.full_name}.`);
          loadData();
        }}
      />

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Candidate Deletion</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to permanently delete <strong>{deleteTarget?.full_name}</strong> and their uploaded resume? This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={deleting} onClick={handleConfirmDelete}>
            {deleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
