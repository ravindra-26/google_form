import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid2 as Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import BusinessCenterIcon from "@mui/icons-material/BusinessCenter";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import SyncIcon from "@mui/icons-material/Sync";
import {
  downloadCandidateResume,
  retryCandidateSheetsSync,
  updateCandidate,
  updateCandidateStatus,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import { NOTICE_PERIOD_OPTIONS } from "./CandidateForm";

const APPLICATION_STATUS_OPTIONS = [
  "New",
  "Screening",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
  "On Hold",
];
import EmploymentSection, {
  createEmptyEmployment,
  mapApiEmploymentsToForm,
  serializeEmploymentsForApi,
  validateEmploymentList,
} from "./EmploymentSection";

function InfoItem({ label, value }) {
  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600}>
        {value || "—"}
      </Typography>
    </Grid>
  );
}

export default function CandidateDetailDialog({
  open,
  candidate,
  initialEditMode = false,
  onClose,
  onUpdated,
}) {
  const { isManagerOrOwner } = useAuth();
  const [editMode, setEditMode] = useState(initialEditMode);
  const [form, setForm] = useState({});
  const [employments, setEmployments] = useState([]);
  const [employmentErrors, setEmploymentErrors] = useState([]);
  const [statusValue, setStatusValue] = useState("New");
  const [notesValue, setNotesValue] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (candidate) {
      setForm({
        full_name: candidate.full_name,
        mobile_number: candidate.mobile_number,
        whatsapp_number: candidate.whatsapp_number,
        email: candidate.email,
        current_location: candidate.current_location,
        date_of_birth: candidate.date_of_birth,
        qualification: candidate.qualification,
        specialization: candidate.specialization,
        college_name: candidate.college_name,
        university_name: candidate.university_name,
        passed_out_year: candidate.passed_out_year,
        percentage: candidate.percentage,
        experience_level: candidate.experience_level,
        total_experience: candidate.total_experience,
        interested_job_role: candidate.interested_job_role,
        preferred_job_location: candidate.preferred_job_location,
        expected_salary: candidate.expected_salary,
        notice_period: candidate.notice_period,
      });
      const mapped = mapApiEmploymentsToForm(candidate.previous_employments || []);
      setEmployments(
        candidate.experience_level === "Experienced" && mapped.length === 0
          ? [createEmptyEmployment()]
          : mapped
      );
      setEmploymentErrors([]);
      setStatusValue(candidate.application_status || "New");
      setNotesValue(candidate.recruiter_notes || "");
      setEditMode(isManagerOrOwner ? initialEditMode : false);
      setError("");
    }
  }, [candidate, initialEditMode, isManagerOrOwner]);

  if (!candidate) return null;

  const handleSaveStatus = async () => {
    setSavingStatus(true);
    setError("");
    try {
      const updated = await updateCandidateStatus(candidate.id, {
        application_status: statusValue,
        recruiter_notes: notesValue,
      });
      onUpdated(updated);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update application status.");
    } finally {
      setSavingStatus(false);
    }
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "experience_level") {
      if (value === "Fresher") {
        setEmployments([]);
        setEmploymentErrors([]);
      } else {
        setEmployments((curr) => (curr.length > 0 ? curr : [createEmptyEmployment()]));
      }
    }
  };

  const handleClearEmploymentError = (index, field, overrideErrors = null) => {
    setEmploymentErrors((prev) => {
      const copy = [...prev];
      if (field === "__validate__" && overrideErrors) {
        copy[index] = overrideErrors;
      } else if (copy[index]?.[field]) {
        copy[index] = { ...copy[index], [field]: "" };
      }
      return copy;
    });
  };

  const handleSave = async () => {
    setError("");
    if (form.experience_level === "Experienced") {
      const { hasErrors, itemErrors } = validateEmploymentList(employments);
      setEmploymentErrors(itemErrors);
      if (hasErrors) {
        setError("Please fix the highlighted previous employment fields before saving.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        passed_out_year: Number(form.passed_out_year),
        percentage: Number(form.percentage),
        previous_employments:
          form.experience_level === "Experienced"
            ? serializeEmploymentsForApi(employments)
            : [],
      };
      const updated = await updateCandidate(candidate.id, payload);
      onUpdated(updated);
      setEditMode(false);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to update candidate details.");
    } finally {
      setSaving(false);
    }
  };

  const handleRetrySync = async () => {
    setSyncing(true);
    setError("");
    try {
      const updated = await retryCandidateSheetsSync(candidate.id);
      onUpdated(updated);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to trigger Google Sheets sync.");
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadResume = async () => {
    try {
      await downloadCandidateResume(
        candidate.id,
        candidate.resume?.original_filename || `${candidate.full_name}_resume.pdf`
      );
    } catch {
      setError("Could not download candidate resume.");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
          <div>
            <Typography variant="h6" fontWeight={700}>
              {editMode ? "Edit Candidate Profile" : candidate.full_name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Registered on {new Date(candidate.created_at).toLocaleString()}
            </Typography>
          </div>
          <Stack direction="row" spacing={1}>
            <Chip
              size="small"
              color={candidate.experience_level === "Fresher" ? "primary" : "secondary"}
              label={candidate.experience_level}
            />
            <Chip
              size="small"
              color={candidate.sheets_synced ? "success" : "warning"}
              label={candidate.sheets_synced ? "Sheets Synced" : "Sheets Pending"}
            />
          </Stack>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {editMode ? (
          <Stack spacing={3} sx={{ pt: 0.5 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Full Name" value={form.full_name || ""} onChange={handleChange("full_name")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Email" value={form.email || ""} onChange={handleChange("email")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Mobile Number" value={form.mobile_number || ""} onChange={handleChange("mobile_number")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="WhatsApp Number" value={form.whatsapp_number || ""} onChange={handleChange("whatsapp_number")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Current Location" value={form.current_location || ""} onChange={handleChange("current_location")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Date of Birth"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={form.date_of_birth || ""}
                  onChange={handleChange("date_of_birth")}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Qualification" value={form.qualification || ""} onChange={handleChange("qualification")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Specialization" value={form.specialization || ""} onChange={handleChange("specialization")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="College Name" value={form.college_name || ""} onChange={handleChange("college_name")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="University Name" value={form.university_name || ""} onChange={handleChange("university_name")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Passed Out Year"
                  type="number"
                  value={form.passed_out_year || ""}
                  onChange={handleChange("passed_out_year")}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  label="Percentage (%)"
                  type="number"
                  value={form.percentage || ""}
                  onChange={handleChange("percentage")}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel>Experience Level</InputLabel>
                  <Select
                    label="Experience Level"
                    value={form.experience_level || "Fresher"}
                    onChange={handleChange("experience_level")}
                  >
                    <MenuItem value="Fresher">Fresher</MenuItem>
                    <MenuItem value="Experienced">Experienced</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Total Experience" value={form.total_experience || ""} onChange={handleChange("total_experience")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Interested Job Role" value={form.interested_job_role || ""} onChange={handleChange("interested_job_role")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Preferred Job Location" value={form.preferred_job_location || ""} onChange={handleChange("preferred_job_location")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField label="Expected Salary" value={form.expected_salary || ""} onChange={handleChange("expected_salary")} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControl fullWidth>
                  <InputLabel>Notice Period</InputLabel>
                  <Select
                    label="Notice Period"
                    value={form.notice_period || "Immediate"}
                    onChange={handleChange("notice_period")}
                  >
                    {NOTICE_PERIOD_OPTIONS.map((opt) => (
                      <MenuItem key={opt} value={opt}>
                        {opt}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            {form.experience_level === "Experienced" && (
              <div>
                <Divider sx={{ mb: 2 }} />
                <Typography variant="subtitle2" color="secondary" gutterBottom fontWeight={700}>
                  Previous Employment Details
                </Typography>
                <EmploymentSection
                  employments={employments}
                  onChange={setEmployments}
                  errors={employmentErrors}
                  onClearItemError={handleClearEmploymentError}
                />
              </div>
            )}
          </Stack>
        ) : (
          <Stack spacing={2.5}>
            <div>
              <Typography variant="subtitle2" color="primary" gutterBottom>
                Personal Details
              </Typography>
              <Grid container spacing={1.5}>
                <InfoItem label="Full Name" value={candidate.full_name} />
                <InfoItem label="Email Address" value={candidate.email} />
                <InfoItem label="Mobile Number" value={candidate.mobile_number} />
                <InfoItem label="WhatsApp Number" value={candidate.whatsapp_number} />
                <InfoItem label="Current Location" value={candidate.current_location} />
                <InfoItem label="Date of Birth" value={candidate.date_of_birth} />
              </Grid>
            </div>
            <Divider />
            <div>
              <Typography variant="subtitle2" color="secondary" gutterBottom>
                Educational Details
              </Typography>
              <Grid container spacing={1.5}>
                <InfoItem label="Qualification" value={candidate.qualification} />
                <InfoItem label="Specialization" value={candidate.specialization} />
                <InfoItem label="College Name" value={candidate.college_name} />
                <InfoItem label="University Name" value={candidate.university_name} />
                <InfoItem label="Passed Out Year" value={candidate.passed_out_year} />
                <InfoItem label="Percentage" value={`${candidate.percentage}%`} />
              </Grid>
            </div>
            <Divider />
            <div>
              <Typography variant="subtitle2" color="primary" gutterBottom>
                Recruitment Application Status
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, sm: 4 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Application Status</InputLabel>
                    <Select
                      label="Application Status"
                      value={statusValue}
                      onChange={(e) => setStatusValue(e.target.value)}
                    >
                      {APPLICATION_STATUS_OPTIONS.map((opt) => (
                        <MenuItem key={opt} value={opt}>
                          {opt}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 5 }}>
                  <TextField
                    size="small"
                    label="Recruiter Notes"
                    placeholder="Screening feedback or interview notes..."
                    value={notesValue}
                    onChange={(e) => setNotesValue(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    color="secondary"
                    disabled={savingStatus}
                    onClick={handleSaveStatus}
                  >
                    {savingStatus ? "Updating..." : "Save Status"}
                  </Button>
                </Grid>
              </Grid>
            </div>
            <Divider />
            <div>
              <Typography variant="subtitle2" color="primary" gutterBottom>
                Job & Sync Information
              </Typography>
              <Grid container spacing={1.5}>
                <InfoItem label="Experience Level" value={candidate.experience_level} />
                <InfoItem label="Total Experience" value={candidate.total_experience} />
                <InfoItem label="Interested Job Role" value={candidate.interested_job_role} />
                <InfoItem label="Preferred Job Location" value={candidate.preferred_job_location} />
                <InfoItem label="Expected Salary" value={candidate.expected_salary} />
                <InfoItem label="Notice Period" value={candidate.notice_period} />
                <InfoItem
                  label="Resume File"
                  value={
                    candidate.resume
                      ? `${candidate.resume.original_filename} (${(
                          candidate.resume.file_size_bytes / 1024
                        ).toFixed(1)} KB)`
                      : "Not available"
                  }
                />
                <InfoItem label="Google Sheets Status" value={candidate.sheets_sync_status} />
              </Grid>
            </div>

            {candidate.experience_level === "Experienced" && (
              <>
                <Divider />
                <div>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                    <BusinessCenterIcon color="secondary" fontSize="small" />
                    <Typography variant="subtitle2" color="secondary" fontWeight={700}>
                      Previous Employment Details ({candidate.previous_employments?.length || 0})
                    </Typography>
                  </Stack>

                  {!candidate.previous_employments || candidate.previous_employments.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No previous employment records recorded.
                    </Typography>
                  ) : (
                    <Stack spacing={2}>
                      {candidate.previous_employments.map((emp, idx) => (
                        <Paper
                          key={emp.id || idx}
                          variant="outlined"
                          sx={{ p: 2, borderRadius: 2, bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}
                        >
                          <Typography variant="subtitle2" fontWeight={700} color="primary.dark" sx={{ mb: 1 }}>
                            Company #{idx + 1}: {emp.company_name}
                          </Typography>
                          <Grid container spacing={1.5}>
                            <InfoItem label="Company Location" value={emp.company_location} />
                            <InfoItem label="Previous Designation" value={emp.designation} />
                            <InfoItem label="Date of Joining" value={emp.date_of_joining} />
                            <InfoItem label="Relieving / Last Working Date" value={emp.relieving_date} />
                            <InfoItem label="Total Years of Experience" value={emp.total_years_experience} />
                            <InfoItem label="Notice Period" value={emp.notice_period} />
                            <InfoItem label="Last Drawn CTC" value={emp.last_drawn_ctc} />
                            <InfoItem label="Expected CTC" value={emp.expected_ctc} />
                            <InfoItem label="Previous HR Name" value={emp.hr_name} />
                            <InfoItem label="HR Contact Number" value={emp.hr_contact_number} />
                            <Grid size={{ xs: 12 }}>
                              <Typography variant="caption" color="text.secondary" display="block">
                                Reason for Leaving
                              </Typography>
                              <Typography variant="body2" fontWeight={600}>
                                {emp.reason_for_leaving}
                              </Typography>
                            </Grid>
                            <Grid size={{ xs: 12 }}>
                              <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                                <Chip
                                  size="small"
                                  color={emp.relieving_letter_available ? "success" : "default"}
                                  label={`Relieving Letter: ${emp.relieving_letter_available ? "Yes" : "No"}`}
                                />
                                <Chip
                                  size="small"
                                  color={emp.experience_letter_available ? "success" : "default"}
                                  label={`Experience Letter: ${emp.experience_letter_available ? "Yes" : "No"}`}
                                />
                                <Chip
                                  size="small"
                                  color={emp.last_3_months_payslips_available ? "success" : "default"}
                                  label={`Last 3 Months Payslips: ${
                                    emp.last_3_months_payslips_available ? "Yes" : "No"
                                  }`}
                                />
                              </Stack>
                            </Grid>
                          </Grid>
                        </Paper>
                      ))}
                    </Stack>
                  )}
                </div>
              </>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Stack direction="row" spacing={1}>
          {candidate.resume && (
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={handleDownloadResume}>
              Download Resume
            </Button>
          )}
          {!candidate.sheets_synced && !editMode && isManagerOrOwner && (
            <Button
              variant="outlined"
              color="secondary"
              startIcon={<SyncIcon />}
              disabled={syncing}
              onClick={handleRetrySync}
            >
              {syncing ? "Syncing..." : "Sync to Sheets"}
            </Button>
          )}
        </Stack>

        <Stack direction="row" spacing={1}>
          {editMode ? (
            <>
              <Button onClick={() => setEditMode(false)}>Cancel</Button>
              <Button
                variant="contained"
                startIcon={<SaveIcon />}
                disabled={saving}
                onClick={handleSave}
              >
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={onClose}>Close</Button>
              {isManagerOrOwner && (
                <Button variant="contained" startIcon={<EditIcon />} onClick={() => setEditMode(true)}>
                  Edit Details
                </Button>
              )}
            </>
          )}
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
