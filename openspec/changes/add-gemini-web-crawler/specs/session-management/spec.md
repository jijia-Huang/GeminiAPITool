# Session Management Capability

## ADDED Requirements

### Requirement: Google Account Login Flow
The system SHALL support a two-stage login flow: manual headful login for first time, and automatic session recovery for subsequent runs.

#### Scenario: First-time headful login
- **WHEN** running `npm run start:login`
- **THEN** the browser opens in headful mode with visible window
- **AND** the browser navigates to https://gemini.google.com/app
- **AND** the user can manually log in to their Google account
- **AND** if 2FA is required, the user can complete it in the visible window

#### Scenario: Detect successful login
- **WHEN** the user successfully logs in
- **THEN** the system detects the presence of Google Account UI element
- **AND** the system captures all cookies from the browser
- **AND** the system captures all localStorage values

#### Scenario: Save session to file
- **WHEN** login is successful
- **THEN** the system saves all cookies to `data/sessions/google-session.json`
- **AND** the system saves all localStorage values to the same file
- **AND** the file contains a timestamp of when session was saved
- **AND** the system logs "Session saved successfully"

#### Scenario: Restore session on subsequent startup
- **WHEN** the application starts in normal mode
- **THEN** the system loads the session from `data/sessions/google-session.json`
- **AND** the system injects cookies into the browser
- **AND** the system injects localStorage values into the page
- **AND** the system runs in headless mode (no visible window)

### Requirement: Session Validation and Health Check
The system SHALL validate session validity before processing requests and notify users if re-login is needed.

#### Scenario: Validate session is valid
- **WHEN** before processing any user request
- **THEN** the system navigates to https://gemini.google.com/app
- **AND** the system checks for the presence of Google Account indicator
- **AND** if indicator is found, session is considered valid
- **AND** the system caches validation result for 5 minutes

#### Scenario: Detect expired session
- **WHEN** the Google Account indicator is not found
- **THEN** the system marks session as invalid
- **AND** the system logs a warning: "Session expired, please run: npm run start:login"
- **AND** the system returns 401 error for API requests
- **AND** the error message includes instructions to re-login

#### Scenario: Handle session expiration during request
- **WHEN** a request is being processed and session becomes invalid
- **THEN** the system detects this via JavaScript error or missing UI
- **AND** the system stops the operation
- **AND** the system returns an error with message "Google session expired"
- **AND** the system suggests running the login command again

### Requirement: Cookie and LocalStorage Persistence
The system SHALL securely persist and restore authentication cookies and localStorage data.

#### Scenario: Save all browser cookies
- **WHEN** session is being saved
- **THEN** the system retrieves all cookies from the browser
- **AND** the system stores them with their attributes (name, value, domain, path, expiry)
- **AND** the system excludes any sensitive attributes if needed

#### Scenario: Restore cookies to new browser instance
- **WHEN** loading session in a new browser instance
- **THEN** the system reads cookies from stored file
- **AND** the system injects each cookie into the browser context
- **AND** the cookies are available for HTTP requests

#### Scenario: Save and restore localStorage
- **WHEN** session is being saved
- **THEN** the system captures all localStorage key-value pairs from the page
- **AND** the system saves them to the session file

#### Scenario: Inject localStorage to page
- **WHEN** a page is loaded with restored session
- **THEN** the system injects all localStorage values before other scripts run
- **AND** the page can access values via window.localStorage API

### Requirement: Session File Management
The system SHALL manage session files securely and reliably.

#### Scenario: Create session directory
- **WHEN** application starts for the first time
- **THEN** the system creates `data/sessions/` directory if it doesn't exist
- **AND** the system sets appropriate file permissions

#### Scenario: Session file format
- **WHEN** session is saved
- **THEN** the file is in JSON format
- **AND** it contains: { cookies: [], localStorage: {}, savedAt: timestamp }
- **AND** the file is readable and can be manually inspected

#### Scenario: Handle corrupted session file
- **WHEN** the session file is corrupted or invalid JSON
- **THEN** the system logs an error
- **AND** the system prompts user to run login again
- **AND** a new valid session file is created after re-login

#### Scenario: Overwrite old session
- **WHEN** a new session is saved
- **THEN** the old session file is overwritten
- **AND** only one active session is stored at a time
- **AND** a backup copy is not automatically created

### Requirement: Session Timeout Handling
The system SHALL handle session timeouts gracefully with appropriate retry and notification mechanisms.

#### Scenario: Detect idle session
- **WHEN** session validation fails due to timeout
- **THEN** the system logs: "Session validation timeout"
- **AND** the system marks session as potentially expired
- **AND** the next request will re-validate

#### Scenario: Recover from temporary network issue
- **WHEN** session validation fails due to network error
- **THEN** the system retries validation up to 3 times with exponential backoff
- **AND** if all retries fail, the session is marked as invalid
- **AND** the user is notified to check network connection

#### Scenario: Handle Google logout
- **WHEN** user manually logs out from Google account
- **THEN** the system detects this on next validation
- **AND** the system marks session as invalid
- **AND** the system returns 401 error with message "Not logged in"

