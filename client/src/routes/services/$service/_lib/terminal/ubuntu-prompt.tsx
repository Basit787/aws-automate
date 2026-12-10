type UbuntuPromptProps = {
  user: string;
  host: string;
  path: string;
};

export const UbuntuPrompt = ({ user, host, path }: UbuntuPromptProps) => {
  return (
    <span>
      <span className="font-bold text-[#8AE234]">
        {user}@{host}
      </span>
      :<span className="font-bold text-[#729FCF]">{path}</span>
      {user === 'root' ? '#' : '$'}
    </span>
  );
};
