/* eslint-disable react/prop-types */
import { Fragment, useState } from "react";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import { Box, Button, Typography } from "@mui/material";

function CodeBlock({ code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Ignore clipboard denial in non-HTTPS contexts. */
    }
  };

  return (
    <Box sx={{ position: "relative", my: 1 }}>
      <Button
        size="small"
        variant="outlined"
        onClick={handleCopy}
        startIcon={copied ? <CheckRoundedIcon sx={{ fontSize: 13 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 13 }} />}
        sx={{
          position: "absolute",
          top: 8,
          right: 8,
          minWidth: 0,
          px: 1,
          py: 0.25,
          fontSize: 11.5,
          bgcolor: "rgba(15, 23, 42, 0.85)",
          color: "#E2E8F0",
          borderColor: "rgba(148, 163, 184, 0.35)",
          "&:hover": {
            bgcolor: "#1E293B",
            borderColor: "#94A3B8",
          },
        }}
      >
        {copied ? "복사됨" : "복사"}
      </Button>
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 1.5,
          pt: 4.25,
          borderRadius: "10px",
          bgcolor: "#0F172A",
          color: "#F8FAFC",
          fontSize: 13,
          lineHeight: 1.6,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        }}
      >
        {code}
      </Box>
    </Box>
  );
}

function renderInline(text, keyPrefix) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https:\/\/[^)\s]+\)|https:\/\/[^\s<>()]+)/g);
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
    const mdLink = part.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
    if (mdLink) {
      return (
        <Box
          component="a"
          key={key}
          href={mdLink[2]}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ color: "#0369A1", textDecoration: "underline", wordBreak: "break-all" }}
        >
          {mdLink[1]}
        </Box>
      );
    }
    if (/^https:\/\/[^\s<>()]+$/.test(part)) {
      const cleaned = part.replace(/[.,;!?]+$/, "");
      const trailing = part.slice(cleaned.length);
      return (
        <Fragment key={key}>
          <Box
            component="a"
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            sx={{ color: "#0369A1", textDecoration: "underline", wordBreak: "break-all" }}
          >
            {cleaned}
          </Box>
          {trailing}
        </Fragment>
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
      blocks.push(<CodeBlock key={`code-${idx}`} code={codeLines.join("\n")} />);
      continue;
    }

    const imageMatch = trimmed.match(/^!\[([^\]]*)\]\((https:\/\/[^)\s]+)\)$/);
    if (imageMatch) {
      blocks.push(
        <Box key={`img-${idx}`} sx={{ my: 1 }}>
          <Box
            component="img"
            src={imageMatch[2]}
            alt={imageMatch[1] || "유튜브 썸네일"}
            loading="lazy"
            sx={{
              maxWidth: 260,
              width: "100%",
              height: "auto",
              borderRadius: "8px",
              border: "1px solid #E2E8F0",
              display: "block",
            }}
          />
        </Box>,
      );
      idx += 1;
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
