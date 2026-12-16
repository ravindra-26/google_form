import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid2 as Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddBusinessIcon from "@mui/icons-material/AddBusiness";
import BusinessCenterIcon from "@mui/icons-material/BusinessCenter";
import CheckIcon from "@mui/icons-material/Check";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditIcon from "@mui/icons-material/Edit";

const MOBILE_REGEX = /^[6-9]\d{9}$/;

export const EMPLOYMENT_NOTICE_OPTIONS = [
  "Immediate",
  "15 Days",
  "30 Days",
  "45 Days",
  "60 Days",
  "90 Days",
  "Served Notice Period",
];

function normalizePhoneDigits(val) {
  let digits = (val || "").replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91") && digits.length === 13) digits = digits.slice(3);
  else if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return digits;
}

export function createEmptyEmployment() {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    company_name: "",
    company_location: "",
    designation: "",
    date_of_joining: "",
    relieving_date: "",
    total_years_experience: "",
    last_drawn_ctc: "",
    expected_ctc: "",
    notice_period: "30 Days",
    reason_for_leaving: "",
    hr_name: "",
    hr_contact_number: "",
    relieving_letter_available: "Yes",
    experience_letter_available: "Yes",
    last_3_months_payslips_available: "Yes",
    isEditing: true,
  };
}

export function mapApiEmploymentsToForm(employments = []) {
  return employments.map((emp) => ({
    localKey: emp.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    company_name: emp.company_name || "",
    company_location: emp.company_location || "",
    designation: emp.designation || "",
    date_of_joining: emp.date_of_joining || "",
    relieving_date: emp.relieving_date || "",
    total_years_experience: emp.total_years_experience || "",
    last_drawn_ctc: emp.last_drawn_ctc || "",
    expected_ctc: emp.expected_ctc || "",
    notice_period: emp.notice_period || "30 Days",
    reason_for_leaving: emp.reason_for_leaving || "",
    hr_name: emp.hr_name || "",
    hr_contact_number: emp.hr_contact_number || "",
    relieving_letter_available: emp.relieving_letter_available ? "Yes" : "No",
    experience_letter_available: emp.experience_letter_available ? "Yes" : "No",
    last_3_months_payslips_available: emp.last_3_months_payslips_available ? "Yes" : "No",
    isEditing: false,
  }));
}

export function validateSingleEmployment(emp) {
  const errs = {};
  const todayStr = new Date().toISOString().split("T")[0];

  if (!emp.company_name?.trim() || emp.company_name.trim().length < 2) {
    errs.company_name = "Previous company name is required.";
  }
  if (!emp.company_location?.trim() || emp.company_location.trim().length < 2) {
    errs.company_location = "Company location is required.";
  }
  if (!emp.designation?.trim() || emp.designation.trim().length < 2) {
    errs.designation = "Previous designation is required.";
  }
  if (!emp.date_of_joining) {
    errs.date_of_joining = "Date of joining is required.";
  } else if (emp.date_of_joining > todayStr) {
    errs.date_of_joining = "Date of joining cannot be in the future.";
  }
  if (!emp.relieving_date) {
    errs.relieving_date = "Relieving date / last working date is required.";
  } else if (emp.date_of_joining && emp.relieving_date < emp.date_of_joining) {
    errs.relieving_date = "Relieving date must be on or after the date of joining.";
  }
  if (!emp.total_years_experience?.trim()) {
    errs.total_years_experience = "Total years of experience is required.";
  }
  if (!emp.last_drawn_ctc?.trim()) {
    errs.last_drawn_ctc = "Last drawn CTC is required.";
  }
  if (!emp.expected_ctc?.trim()) {
    errs.expected_ctc = "Expected CTC is required.";
  }
  if (!emp.notice_period?.trim()) {
    errs.notice_period = "Notice period is required.";
  }
  if (!emp.reason_for_leaving?.trim() || emp.reason_for_leaving.trim().length < 2) {
    errs.reason_for_leaving = "Reason for leaving is required.";
  }
  if (!emp.hr_name?.trim() || emp.hr_name.trim().length < 2) {
    errs.hr_name = "Previous HR name is required.";
  }
  const hrDigits = normalizePhoneDigits(emp.hr_contact_number);
  if (!MOBILE_REGEX.test(hrDigits)) {
    errs.hr_contact_number = "Enter a valid 10-digit HR contact number starting with 6-9.";
  }
  if (!["Yes", "No"].includes(emp.relieving_letter_available)) {
    errs.relieving_letter_available = "Select Yes or No.";
  }
  if (!["Yes", "No"].includes(emp.experience_letter_available)) {
    errs.experience_letter_available = "Select Yes or No.";
  }
  if (!["Yes", "No"].includes(emp.last_3_months_payslips_available)) {
    errs.last_3_months_payslips_available = "Select Yes or No.";
  }

  return errs;
}

export function validateEmploymentList(employments) {
  const itemErrors = employments.map((emp) => validateSingleEmployment(emp));
  const hasErrors = itemErrors.some((errObj) => Object.keys(errObj).length > 0);
  return { hasErrors, itemErrors };
}

export function serializeEmploymentsForApi(employments) {
  return employments.map((emp) => ({
    company_name: emp.company_name.trim(),
    company_location: emp.company_location.trim(),
    designation: emp.designation.trim(),
    date_of_joining: emp.date_of_joining,
    relieving_date: emp.relieving_date,
    total_years_experience: emp.total_years_experience.trim(),
    last_drawn_ctc: emp.last_drawn_ctc.trim(),
    expected_ctc: emp.expected_ctc.trim(),
    notice_period: emp.notice_period.trim(),
    reason_for_leaving: emp.reason_for_leaving.trim(),
    hr_name: emp.hr_name.trim(),
    hr_contact_number: normalizePhoneDigits(emp.hr_contact_number),
    relieving_letter_available: emp.relieving_letter_available === "Yes",
    experience_letter_available: emp.experience_letter_available === "Yes",
    last_3_months_payslips_available: emp.last_3_months_payslips_available === "Yes",
  }));
}

function YesNoField({ label, value, onChange, error }) {
  return (
    <FormControl component="fieldset" error={Boolean(error)} fullWidth>
      <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ mb: 0.25 }}>
        {label} *
      </Typography>
      <RadioGroup row value={value} onChange={onChange}>
        <FormControlLabel value="Yes" control={<Radio size="small" color="primary" />} label="Yes" />
        <FormControlLabel value="No" control={<Radio size="small" color="secondary" />} label="No" />
      </RadioGroup>
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  );
}

export default function EmploymentSection({
  employments,
  onChange,
  errors = [],
  onClearItemError,
}) {
  const [deleteIndex, setDeleteIndex] = useState(null);

  const handleFieldChange = (index, field) => (event) => {
    const value = event.target.value;
    const updated = employments.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    onChange(updated);
    if (onClearItemError) {
      onClearItemError(index, field);
    }
  };

  const handleToggleEdit = (index, editingState) => {
    const updated = employments.map((item, idx) =>
      idx === index ? { ...item, isEditing: editingState } : item
    );
    onChange(updated);
  };

  const handleSaveCard = (index) => {
    const errs = validateSingleEmployment(employments[index]);
    if (Object.keys(errs).length > 0) {
      if (onClearItemError) {
        onClearItemError(index, "__validate__", errs);
      }
      return;
    }
    handleToggleEdit(index, false);
  };

  const handleAddCompany = () => {
    onChange([...employments, createEmptyEmployment()]);
  };

  const handleDeleteRequest = (index) => {
    const target = employments[index];
    const hasContent =
      target.company_name.trim() || target.designation.trim() || target.company_location.trim();
    if (hasContent) {
      setDeleteIndex(index);
    } else {
      performDelete(index);
    }
  };

  const performDelete = (index) => {
    const remaining = employments.filter((_, idx) => idx !== index);
    onChange(remaining.length > 0 ? remaining : [createEmptyEmployment()]);
    setDeleteIndex(null);
  };

  return (
    <Box sx={{ mb: 4 }}>
      <Stack spacing={2.5}>
        {employments.map((emp, index) => {
          const itemErrors = errors[index] || {};
          const isEditing = emp.isEditing !== false || Object.keys(itemErrors).length > 0;

          return (
            <Paper
              key={emp.localKey || index}
              variant="outlined"
              sx={{
                p: { xs: 2, sm: 3 },
                borderRadius: 3,
                borderColor: Object.keys(itemErrors).length > 0 ? "error.main" : "#CBD5E1",
                bgcolor: isEditing ? "#FFFFFF" : "#F8FAFC",
              }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "flex-start", sm: "center" }}
                spacing={1}
                sx={{ mb: 2 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <BusinessCenterIcon color="secondary" fontSize="small" />
                  <Typography variant="subtitle1" fontWeight={700} color="primary.dark">
                    {emp.company_name.trim()
                      ? `Company #${index + 1}: ${emp.company_name}`
                      : `Previous Company #${index + 1}`}
                  </Typography>
                  {!isEditing && <Chip label="Saved" color="success" size="small" variant="outlined" />}
                </Stack>

                <Stack direction="row" spacing={1}>
                  {isEditing ? (
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      startIcon={<CheckIcon />}
                      onClick={() => handleSaveCard(index)}
                    >
                      Save Entry
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="outlined"
                      color="secondary"
                      startIcon={<EditIcon />}
                      onClick={() => handleToggleEdit(index, true)}
                    >
                      Edit
                    </Button>
                  )}

                  <Tooltip
                    title={
                      employments.length === 1
                        ? "Reset company entry"
                        : "Delete this company record"
                    }
                  >
                    <IconButton
                      size="small"
                      color="error"
                      aria-label={`delete company ${index + 1}`}
                      onClick={() => handleDeleteRequest(index)}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Stack>

              {isEditing ? (
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Previous Company Name"
                      placeholder="e.g., Cipla Ltd"
                      value={emp.company_name}
                      onChange={handleFieldChange(index, "company_name")}
                      error={Boolean(itemErrors.company_name)}
                      helperText={itemErrors.company_name}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Company Location"
                      placeholder="e.g., Hyderabad"
                      value={emp.company_location}
                      onChange={handleFieldChange(index, "company_location")}
                      error={Boolean(itemErrors.company_location)}
                      helperText={itemErrors.company_location}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Previous Designation"
                      placeholder="e.g., QC Chemist"
                      value={emp.designation}
                      onChange={handleFieldChange(index, "designation")}
                      error={Boolean(itemErrors.designation)}
                      helperText={itemErrors.designation}
                    />
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Date of Joining"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                      value={emp.date_of_joining}
                      onChange={handleFieldChange(index, "date_of_joining")}
                      error={Boolean(itemErrors.date_of_joining)}
                      helperText={itemErrors.date_of_joining}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Relieving Date / Last Working Date"
                      type="date"
                      InputLabelProps={{ shrink: true }}
                      value={emp.relieving_date}
                      onChange={handleFieldChange(index, "relieving_date")}
                      error={Boolean(itemErrors.relieving_date)}
                      helperText={itemErrors.relieving_date}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Total Years of Experience"
                      placeholder="e.g., 2.5 Years"
                      value={emp.total_years_experience}
                      onChange={handleFieldChange(index, "total_years_experience")}
                      error={Boolean(itemErrors.total_years_experience)}
                      helperText={itemErrors.total_years_experience}
                    />
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Last Drawn CTC"
                      placeholder="e.g., 4.2 LPA"
                      value={emp.last_drawn_ctc}
                      onChange={handleFieldChange(index, "last_drawn_ctc")}
                      error={Boolean(itemErrors.last_drawn_ctc)}
                      helperText={itemErrors.last_drawn_ctc}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Expected CTC"
                      placeholder="e.g., 5.5 LPA"
                      value={emp.expected_ctc}
                      onChange={handleFieldChange(index, "expected_ctc")}
                      error={Boolean(itemErrors.expected_ctc)}
                      helperText={itemErrors.expected_ctc}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth required error={Boolean(itemErrors.notice_period)}>
                      <InputLabel>Notice Period</InputLabel>
                      <Select
                        label="Notice Period"
                        value={emp.notice_period}
                        onChange={handleFieldChange(index, "notice_period")}
                      >
                        {EMPLOYMENT_NOTICE_OPTIONS.map((opt) => (
                          <MenuItem key={opt} value={opt}>
                            {opt}
                          </MenuItem>
                        ))}
                      </Select>
                      {itemErrors.notice_period && (
                        <FormHelperText>{itemErrors.notice_period}</FormHelperText>
                      )}
                    </FormControl>
                  </Grid>

                  <Grid size={{ xs: 12, md: 4 }}>
                    <TextField
                      required
                      label="Reason for Leaving"
                      placeholder="e.g., Career growth & better opportunity"
                      value={emp.reason_for_leaving}
                      onChange={handleFieldChange(index, "reason_for_leaving")}
                      error={Boolean(itemErrors.reason_for_leaving)}
                      helperText={itemErrors.reason_for_leaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="Previous HR Name"
                      placeholder="e.g., Ananya Rao"
                      value={emp.hr_name}
                      onChange={handleFieldChange(index, "hr_name")}
                      error={Boolean(itemErrors.hr_name)}
                      helperText={itemErrors.hr_name}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      required
                      label="HR Contact Number"
                      placeholder="10-digit mobile number"
                      value={emp.hr_contact_number}
                      onChange={handleFieldChange(index, "hr_contact_number")}
                      error={Boolean(itemErrors.hr_contact_number)}
                      helperText={itemErrors.hr_contact_number}
                    />
                  </Grid>

                  <Grid size={{ xs: 12, sm: 4 }}>
                    <YesNoField
                      label="Relieving Letter Available"
                      value={emp.relieving_letter_available}
                      onChange={handleFieldChange(index, "relieving_letter_available")}
                      error={itemErrors.relieving_letter_available}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <YesNoField
                      label="Experience Letter Available"
                      value={emp.experience_letter_available}
                      onChange={handleFieldChange(index, "experience_letter_available")}
                      error={itemErrors.experience_letter_available}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <YesNoField
                      label="Last 3 Months Payslips Available"
                      value={emp.last_3_months_payslips_available}
                      onChange={handleFieldChange(index, "last_3_months_payslips_available")}
                      error={itemErrors.last_3_months_payslips_available}
                    />
                  </Grid>
                </Grid>
              ) : (
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <Typography variant="caption" color="text.secondary">Designation & Location</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {emp.designation} • {emp.company_location}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <Typography variant="caption" color="text.secondary">Tenure & Experience</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {emp.date_of_joining} to {emp.relieving_date} ({emp.total_years_experience})
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <Typography variant="caption" color="text.secondary">CTC & Notice Period</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      Last: {emp.last_drawn_ctc} | Exp: {emp.expected_ctc} ({emp.notice_period})
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="text.secondary">HR Contact</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {emp.hr_name} ({emp.hr_contact_number})
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="text.secondary">Reason for Leaving</Typography>
                    <Typography variant="body2" fontWeight={600}>
                      {emp.reason_for_leaving}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                      <Chip
                        size="small"
                        color={emp.relieving_letter_available === "Yes" ? "success" : "default"}
                        label={`Relieving Letter: ${emp.relieving_letter_available}`}
                      />
                      <Chip
                        size="small"
                        color={emp.experience_letter_available === "Yes" ? "success" : "default"}
                        label={`Experience Letter: ${emp.experience_letter_available}`}
                      />
                      <Chip
                        size="small"
                        color={emp.last_3_months_payslips_available === "Yes" ? "success" : "default"}
                        label={`3M Payslips: ${emp.last_3_months_payslips_available}`}
                      />
                    </Stack>
                  </Grid>
                </Grid>
              )}
            </Paper>
          );
        })}
      </Stack>

      <Box sx={{ mt: 2 }}>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          startIcon={<AddBusinessIcon />}
          onClick={handleAddCompany}
        >
          Add Another Company
        </Button>
      </Box>

      <Dialog open={deleteIndex !== null} onClose={() => setDeleteIndex(null)}>
        <DialogTitle>Remove Company Record</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to remove{" "}
            <strong>
              {deleteIndex !== null && employments[deleteIndex]?.company_name
                ? employments[deleteIndex].company_name
                : "this company entry"}
            </strong>
            ?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteIndex(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => performDelete(deleteIndex)}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
