import { ImageResponse } from "next/og";

export const SOCIAL_CARD_SIZE = {
  width: 1200,
  height: 630,
};

export const SOCIAL_CARD_ALT =
  "IEEE-Eta Kappa Nu (IEEE-HKN) Beta Epsilon Chapter at the University of Michigan";

export function renderSocialCard(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#002855",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top 3-color IEEE-HKN Brand Accent Bar */}
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "10px",
          }}
        >
          <div style={{ flex: 1, backgroundColor: "#FFC72C" }} />
          <div style={{ flex: 1, backgroundColor: "#00629B" }} />
          <div style={{ flex: 1, backgroundColor: "#BA0C2F" }} />
        </div>

        {/* Main Editorial Content */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 72px 48px 72px",
          }}
        >
          {/* Header Lockup */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "24px",
            }}
          >
            {/* Unrotated Triple Diamond Mark */}
            <svg
              width="84"
              height="56"
              viewBox="0 0 60 40"
              style={{ flexShrink: 0 }}
            >
              <polygon
                points="30,2 58,20 30,38 2,20"
                fill="none"
                stroke="#FFC72C"
                strokeWidth="3.5"
              />
              <polygon points="30,7 50,20 30,33 10,20" fill="#FFFFFF" />
            </svg>

            <div
              style={{
                width: "2px",
                height: "48px",
                backgroundColor: "rgba(255, 255, 255, 0.25)",
              }}
            />

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  color: "#FFFFFF",
                }}
              >
                IEEE-Eta Kappa Nu
              </span>
              <span
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: "#FFC72C",
                }}
              >
                Beta Epsilon Chapter
              </span>
            </div>
          </div>

          {/* Center Statement */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "22px",
              maxWidth: "980px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div
                style={{
                  width: "32px",
                  height: "3px",
                  backgroundColor: "#FFC72C",
                }}
              />
              <span
                style={{
                  fontSize: "16px",
                  fontWeight: 700,
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  color: "#FFC72C",
                }}
              >
                The EECS Honor Society · University of Michigan
              </span>
            </div>

            <div
              style={{
                fontSize: "62px",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.02em",
                color: "#FFFFFF",
              }}
            >
              Scholarship, Character, and Attitude.
            </div>

            <div
              style={{
                fontSize: "24px",
                lineHeight: 1.45,
                color: "#CBD5E1",
                maxWidth: "880px",
              }}
            >
              Student tutoring, peer mentorship, community outreach, and corporate
              partnerships for Electrical Engineering and Computer Science at Michigan.
            </div>
          </div>

          {/* Architectural Footer Strip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid rgba(255, 255, 255, 0.22)",
              paddingTop: "24px",
            }}
          >
            <span
              style={{
                fontSize: "15px",
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#94A3B8",
              }}
            >
              EECS Building · 1301 Beal Ave · Ann Arbor, MI
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "#FFC72C",
              }}
            >
              hkn.eecs.umich.edu
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...SOCIAL_CARD_SIZE,
    }
  );
}
