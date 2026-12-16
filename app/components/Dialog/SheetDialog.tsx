import DialogFrame from "./DialogFrame";

export type SheetDialogProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
};

const SHEET =
  "max-md:mb-0 max-md:w-full max-md:max-w-none max-md:max-h-[88dvh] max-md:overscroll-contain max-md:rounded-b-none max-md:rounded-t-2xl max-md:shadow-2xl";

// A dialog that slides up from the bottom on a phone, like the week sheet, and is centred on a laptop
const SheetDialog = (props: SheetDialogProps) => (
  <DialogFrame
    {...props}
    className={SHEET}
    bodyClassName="px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6"
    handle={<div aria-hidden className="md:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />}
  />
);

export default SheetDialog;
