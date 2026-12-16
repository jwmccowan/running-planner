import DialogFrame from "./DialogFrame";

export type DialogProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
};

// A dialog in the middle of the screen. Focus returns to what opened it when it goes
const Dialog = (props: DialogProps) => <DialogFrame {...props} className="" bodyClassName="p-4 md:p-6" />;

export default Dialog;
