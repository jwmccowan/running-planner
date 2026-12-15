// The avatar's letters: first and last name's initials, or the email's first letter with no name
export const initials = (user: { email: string; name: string }): string => {
  const words = user.name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return user.email.slice(0, 1).toUpperCase();
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
};
