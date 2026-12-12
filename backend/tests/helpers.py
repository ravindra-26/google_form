def valid_candidate_payload(**overrides):
    data = {
        "full_name": "Aarav Sharma",
        "mobile_number": "9876543210",
        "whatsapp_number": "9876543210",
        "email": "aarav.sharma@example.com",
        "current_location": "Hyderabad",
        "date_of_birth": "2001-05-14",
        "qualification": "B.Pharm",
        "specialization": "Pharmaceutical Sciences",
        "college_name": "NIPER Hyderabad",
        "university_name": "NIPER",
        "passed_out_year": "2024",
        "percentage": "82.5",
        "experience_level": "Fresher",
        "total_experience": "0 Years",
        "interested_job_role": "Quality Control (QC)",
        "preferred_job_location": "Hyderabad",
        "expected_salary": "3.5 LPA",
        "notice_period": "Immediate",
    }
    data.update(overrides)
    return data
