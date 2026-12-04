export const TALK_MESSAGE_CIRCLE_PATH =
  "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719";

export const BOJOGAE_TALK_BUTTON_SX = {
  px: 1.25,
  py: 0.55,
  minWidth: 0,
  borderRadius: "8px",
  bgcolor: "#FFFBEB",
  color: "#B45309",
  border: "1px solid #FCD34D",
  fontSize: "12px",
  fontWeight: 900,
  lineHeight: 1.4,
  textTransform: "none",
  boxShadow: "none",
  "&:hover": {
    bgcolor: "#FEF3C7",
    borderColor: "#F59E0B",
    boxShadow: "none",
  },
  "&.Mui-disabled": {
    opacity: 0.55,
    bgcolor: "#FFFBEB",
    color: "#B45309",
    borderColor: "#FCD34D",
  },
  "& .MuiButton-startIcon": {
    mr: 0.6,
    ml: 0,
  },
};

export const BOJOGAE_TALK_BUTTON_COMPACT_SX = {
  ...BOJOGAE_TALK_BUTTON_SX,
  px: 1.1,
  py: 0.3,
  fontSize: "11.5px",
};
