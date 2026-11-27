# FaceScan Attendance System — V1 PRD

## Overview

Build an **offline Android face attendance app** where a teacher can enroll students by capturing their faces, then take **one classroom group photo** to automatically recognize students and mark attendance.

The entire recognition pipeline runs **locally on the Android device**. No server is required for face recognition.

The priority is **good recognition accuracy with a simple V1 architecture**.

---

# Goal

Teacher workflow should be as simple as:

**Create Class → Add Students → Enroll Faces → Take Group Photo → Review Attendance → Confirm**

---

# Tech Stack

* **Android:** Kotlin
* **Camera:** CameraX
* **Face Detection:** SCRFD
* **Face Recognition:** ArcFace-compatible MobileFaceNet model
* **Inference:** ONNX Runtime Mobile
* **Database:** SQLite / Room
* **Matching:** Cosine Similarity
* **Storage:** Local only

All models should be bundled inside the APK.

---

# Core Features

## 1. Create Class

Teacher can:

* Create class
* Enter class name
* Section
* Semester (optional)

Example:

* CSE 3A
* BCA 2B

---

## 2. Add Student

Fields:

* Name
* Roll Number
* Student ID (optional)

Then tap **Enroll Face**.

---

## 3. Face Enrollment

Capture **5 face photos** for every student.

Required angles:

1. Straight
2. Slight left
3. Slight right
4. Slight up/down
5. Natural expression

The app automatically checks:

* Only one face exists
* Face is clear
* Face is large enough
* Image isn't blurry

Bad photos should be rejected with a message.

Example:

> Face is blurry. Please capture again.

After successful capture:

* Generate face embedding
* Store embedding locally
* Save student

**Store embeddings instead of relying on photos for recognition.**

---

## 4. Take Attendance

Teacher opens a class and taps:

**Scan Attendance**

Options:

* Capture classroom photo
* Select photo from gallery

The app should:

1. Detect every face
2. Align faces
3. Generate embeddings
4. Compare with enrolled students
5. Identify recognized students

---

# Recognition Flow

```text
Group Photo

      │

      ▼

SCRFD Face Detection

      │

      ▼

Face Alignment

      │

      ▼

ArcFace / MobileFaceNet

      │

      ▼

Face Embeddings

      │

      ▼

Cosine Similarity Matching

      │

      ▼

Attendance Result
```

---

# Matching Logic

For every detected face:

* Compare against all enrolled student embeddings.
* Find the highest similarity score.
* Compare against the recognition threshold.

Results:

### Confident

Automatically mark student as Present.

### Uncertain

Show the face to the teacher for review.

### Unknown

Do not assign any student.

Important:

**Never mark a student present if confidence is too low.**

False positives are worse than asking the teacher to verify.

---

# Attendance Review

After scanning, show:

* Present students
* Uncertain matches
* Unknown faces
* Absent students

Example:

| Student      | Status  |
| ------------ | ------- |
| Rahul        | Present |
| Aman         | Present |
| Priya        | Present |
| Ananya       | Review  |
| Unknown Face | Unknown |

Teacher can:

* Confirm match
* Change student
* Mark absent
* Ignore unknown

Finally tap:

**Confirm Attendance**

Attendance gets saved locally.

---

# Database

Use Room Database.

## Students

```text
id
name
rollNumber
classId
```

## FaceEmbeddings

```text
id
studentId
embedding
```

## Classes

```text
id
name
section
```

## Attendance

```text
id
classId
date
```

## AttendanceRecords

```text
id
attendanceId
studentId
status
confidence
```

---

# V1 Accuracy Requirements

To maintain good practical accuracy:

* Use **5 enrollment images** instead of one.
* Normalize embeddings before matching.
* Use face alignment before recognition.
* Reject blurry enrollment photos.
* Reject enrollment when multiple faces appear.
* Use configurable similarity threshold.
* Send low-confidence matches for manual review.
* Support multiple faces in one classroom image.

Do **not** try to implement liveness, cloud sync, or advanced multi-photo fusion in V1.

Those belong to V2.

---

# Non-Goals for V1

Do NOT build:

* Face anti-spoofing
* Cloud biometric storage
* Admin dashboard
* Multi-device synchronization
* Parent notifications
* Analytics
* Live video attendance
* Continuous face tracking

Keep V1 focused.

---

# Screens

## Dashboard

* Classes
* Recent Attendance

## Class Screen

* Student List
* Add Student
* Scan Attendance
* Attendance History

## Enrollment Screen

* Student Details
* Capture 5 Faces
* Save Student

## Scan Screen

* Camera Preview
* Capture Group Photo
* Processing State

## Review Screen

* Present
* Review
* Unknown
* Absent
* Confirm Attendance

---

# Project Structure

```text
app/

 ├── ui/
 │    ├── dashboard
 │    ├── classes
 │    ├── students
 │    ├── enrollment
 │    └── attendance
 │
 ├── ml/
 │    ├── detector
 │    ├── recognizer
 │    ├── alignment
 │    └── matcher
 │
 ├── database/
 │
 ├── camera/
 │
 └── utils/
```

Keep ML logic independent from UI so models can be replaced later.

---

# Definition of Done

V1 is complete when a teacher can:

* Create a class.
* Add students.
* Enroll each student with 5 face captures.
* Store face embeddings locally.
* Take one classroom group photo.
* Detect multiple faces.
* Recognize enrolled students offline.
* Show uncertain matches separately.
* Manually correct mistakes.
* Confirm and save attendance locally.

The app should work completely without internet and prioritize conservative, reliable recognition over aggressively guessing identities.
