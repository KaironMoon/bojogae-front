/* eslint-disable react/prop-types */
import { Fragment } from "react";
import { Box, Typography } from "@mui/material";

function renderInline(text, keyPrefix) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Box component="strong" key={key} sx={{ fontWeight: 700, color: "#0F172A" }}>
          {part.slice(2, -2)}
        </Box>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <Box
          component="code"
          key={key}
          sx={{
            px: 0.65,
            py: 0.15,
            borderRadius: "6px",
            bgcolor: "#F1F5F9",
            color: "#006E43",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "0.86em",
          }}
        >
          {part.slice(1, -1)}
        </Box>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

function isTableSeparator(line) {
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-*:?\s*\|?$/.test(line.trim());
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export default function AssistantMarkdown({ content }) {
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines = [];
      idx += 1;
      while (idx < lines.length && !lines[idx].trim().startsWith("```")) {
        codeLines.push(lines[idx]);
        idx += 1;
      }
      idx += 1;
      blocks.push(
        <Box
          component="pre"
          key={`code-${idx}`}
          sx={{
            my: 1,
            p: 1.5,
            borderRadius: "10px",
            bgcolor: "#0F172A",
            color: "#F8FAFC",
            fontSize: 13,
            lineHeight: 1.55,
            overflowX: "auto",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
          }}
        >
          {codeLines.join("\n")}
        </Box>,
      );
      continue;
    }

    if (trimmed.includes("|") && idx + 1 < lines.length && isTableSeparator(lines[idx + 1])) {
      const headers = splitTableRow(lines[idx]);
      idx += 2;
      const rows = [];
      while (idx < lines.length && lines[idx].trim().includes("|") && lines[idx].trim() !== "") {
        rows.push(splitTableRow(lines[idx]));
        idx += 1;
      }
      blocks.push(
        <Box key={`tbl-${idx}`} sx={{ my: 1.25, overflowX: "auto", border: "1px solid #E6EAEE", borderRadius: "10px" }}>
          <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <Box component="thead" sx={{ bgcolor: "#ECFDF5" }}>
              <Box component="tr">
                {headers.map((h, cIdx) => (
                  <Box
                    component="th"
                    key={cIdx}
                    sx={{
                      px: 1.25,
                      py: 0.9,
                      textAlign: "left",
                      fontWeight: 700,
                      color: "#006E43",
                      borderBottom: "1px solid #D1FAE5",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {renderInline(h, `th-${idx}-${cIdx}`)}
                  </Box>
                ))}
              </Box>
            </Box>
            <Box component="tbody">
              {rows.map((row, rIdx) => (
                <Box component="tr" key={rIdx} sx={{ "&:not(:last-child) td": { borderBottom: "1px solid #EEF2F6" } }}>
                  {headers.map((_, cIdx) => (
                    <Box component="td" key={cIdx} sx={{ px: 1.25, py: 0.85, color: "#1E293B", verticalAlign: "top" }}>
                      {renderInline(row[cIdx] || "", `td-${idx}-${rIdx}-${cIdx}`)}
                    </Box>
                  ))}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>,
      );
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <Typography
          key={`h-${idx}`}
          sx={{
            mt: 1.25,
            mb: 0.5,
            fontWeight: 800,
            fontSize: level === 1 ? 17 : level === 2 ? 15.5 : 14.5,
            color: "#075A3E",
            lineHeight: 1.45,
          }}
        >
          {renderInline(headingMatch[2], `h-${idx}`)}
        </Typography>,
      );
      idx += 1;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (idx < lines.length && /^[-*•]\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^[-*•]\s+/, ""));
        idx += 1;
      }
      blocks.push(
        <Box component="ul" key={`ul-${idx}`} sx={{ my: 0.75, pl: 2.5, "& li": { mb: 0.45, lineHeight: 1.65 } }}>
          {items.map((item, i) => (
            <Box component="li" key={i} sx={{ fontSize: 14.2, color: "#121314" }}>
              {renderInline(item, `ul-${idx}-${i}`)}
            </Box>
          ))}
        </Box>,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (idx < lines.length && /^\d+[.)]\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^\d+[.)]\s+/, ""));
        idx += 1;
      }
      blocks.push(
        <Box component="ol" key={`ol-${idx}`} sx={{ my: 0.75, pl: 2.5, "& li": { mb: 0.45, lineHeight: 1.65 } }}>
          {items.map((item, i) => (
            <Box component="li" key={i} sx={{ fontSize: 14.2, color: "#121314" }}>
              {renderInline(item, `ol-${idx}-${i}`)}
            </Box>
          ))}
        </Box>,
      );
      continue;
    }

    const paraLines = [];
    while (
      idx < lines.length &&
      lines[idx].trim() !== "" &&
      !lines[idx].trim().startsWith("```") &&
      !/^(#{1,3})\s+/.test(lines[idx].trim()) &&
      !/^[-*•]\s+/.test(lines[idx].trim()) &&
      !/^\d+[.)]\s+/.test(lines[idx].trim())
    ) {
      paraLines.push(lines[idx]);
      idx += 1;
    }
    blocks.push(
      <Typography
        key={`p-${idx}`}
        sx={{
          my: 0.6,
          fontSize: 14.3,
          lineHeight: 1.7,
          color: "#121314",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {renderInline(paraLines.join("\n"), `p-${idx}`)}
      </Typography>,
    );
  }

  return <Box>{blocks}</Box>;
}
