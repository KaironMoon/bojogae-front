import { createTheme } from "@mui/material/styles";
import { brand, brandCssVariables } from "./palette";

const typography = {
  fontFamily: "Pretendard, -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
  allVariants: { letterSpacing: "-0.02em" },
  button: { textTransform: "none", fontWeight: 700 },
};

const containedGreenButton = {
  "--variant-containedColor": brand.accentContrast,
  "--variant-containedBg": brand.accent,
  "&:hover": { "--variant-containedBg": brand.accentHover },
};

export const darkTheme = createTheme({
  typography,
  palette: {
    mode: "dark",
    primary: { main: brand.accent, contrastText: brand.accentContrast },
    background: {
      default: "#241F1D",
      paper: "#352F2D",
      header: "#352F2D",
      footer: "#352F2D",
      leftMenu: "#2D2724",
    },
    text: {
      primary: "#FBF8F5",
      secondary: "#D6C5BB",
    },
    divider: "#53453E",
  },
});

export const lightTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: brand.accent,
      light: brand.tint,
      dark: brand.accentInk,
      contrastText: brand.accentContrast,
    },
    background: {
      default: brand.canvas,
      paper: "#ffffff",
      header: "#ffffff",
      footer: brand.canvas,
      leftMenu: "#ffffff",
    },
    text: {
      primary: brand.ink,
      secondary: brand.muted,
      disabled: "#687682",
    },
    divider: brand.line,
    info: { main: "#6B38FB" },
    warning: { main: "#F59E0B", dark: "#854D0E" },
    error: { main: "#F04452", dark: "#A91E34" },
    success: { main: "#008A49" },
    action: {
      hover: "rgba(3, 199, 90, 0.06)",
      selected: "rgba(3, 199, 90, 0.12)",
      focus: "rgba(0, 110, 67, 0.14)",
      disabledBackground: brand.disabled,
    },
  },
  typography,
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        "@font-face": {
          fontFamily: "Pretendard",
          fontStyle: "normal",
          fontWeight: "45 920",
          fontDisplay: "swap",
          src: 'url("/fonts/PretendardVariable-1.3.9.woff2") format("woff2")',
        },
        ":root": brandCssVariables,
        "::selection": { backgroundColor: brand.tintHover, color: brand.ink },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10 },
        containedPrimary: containedGreenButton,
        containedSuccess: containedGreenButton,
        textPrimary: { color: brand.accentInk },
        outlinedPrimary: {
          color: brand.accentInk, borderColor: brand.accent,
          "&:hover": { backgroundColor: brand.tint, borderColor: brand.accentInk },
        },
      },
    },
    MuiLink: { defaultProps: { color: "primary.dark" } },
    MuiTab: { styleOverrides: { root: { "&.Mui-selected": { color: brand.accentInk } } } },
    MuiTabs: { styleOverrides: { indicator: { backgroundColor: brand.accentInk } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: brand.accentInk } },
        notchedOutline: { borderColor: brand.line },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { "&.Mui-focused": { color: brand.accentInk } } } },
    MuiCheckbox: { styleOverrides: { colorPrimary: { "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: brand.accentInk } } } },
    MuiRadio: { styleOverrides: { colorPrimary: { "&.Mui-checked": { color: brand.accentInk } } } },
    MuiCircularProgress: { styleOverrides: { colorPrimary: { color: brand.accentInk } } },
    MuiPaper: {
      styleOverrides: { root: { backgroundColor: "#FFFFFF", border: `1px solid ${brand.line}`, "&.MuiPaper-rounded": { borderRadius: "18px" } }, outlined: { borderColor: brand.line } },
    },
    MuiCard: { styleOverrides: { root: { border: `1px solid ${brand.line}`, borderRadius: "18px" } } },
    MuiAlert: { styleOverrides: {
      standardInfo: { color: "#4020A0", backgroundColor: "#F3EEFF", "& .MuiAlert-icon": { color: "#6B38FB" } },
    } },
    MuiChip: { styleOverrides: {
      colorPrimary: { "&.MuiChip-outlined": { color: brand.accentInk } },
      colorWarning: { color: "#854D0E", backgroundColor: "#FFFBEB", borderColor: "#F59E0B" },
      colorInfo: { color: "#4020A0", backgroundColor: "#F3EEFF" },
      colorSuccess: { color: "#006E43", backgroundColor: "#ECFDF5" },
    } },
    MuiFormLabel: { styleOverrides: { asterisk: { color: "#F04452" } } },
    MuiDialog: {
      styleOverrides: {
        paper: {
          "@media (max-width: 899.95px)": {
            margin: 10,
            width: "calc(100% - 20px)",
            maxWidth: "calc(100% - 20px)",
            maxHeight: "calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
          },
          "@media (max-width: 599.95px)": {
            margin: 6,
            width: "calc(100vw - 12px)",
            maxWidth: "calc(100vw - 12px)",
            maxHeight: "calc(100dvh - 12px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
            borderRadius: "14px",
          },
        },
        paperFullWidth: {
          "@media (max-width: 899.95px)": {
            width: "calc(100% - 20px)",
          },
          "@media (max-width: 599.95px)": {
            width: "calc(100vw - 12px)",
          },
        },
        paperFullScreen: {
          "@media (max-width: 899.95px)": {
            margin: 0,
            width: "100%",
            maxWidth: "100%",
            maxHeight: "100dvh",
            borderRadius: 0,
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          "@media (max-width: 599.95px)": {
            padding: "11px 13px",
            fontSize: "1.02rem",
            lineHeight: 1.35,
          },
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          "@media (max-width: 599.95px)": {
            padding: "11px 13px",
          },
        },
        dividers: {
          "@media (max-width: 599.95px)": {
            padding: "11px 13px",
          },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          "@media (max-width: 599.95px)": {
            padding: "9px 12px",
            gap: "6px",
            flexWrap: "wrap",
            "& > :not(style) ~ :not(style)": {
              marginLeft: 0,
            },
          },
        },
      },
    },
  },
});
