const messages = {
  label: "Ver a palavra",
  title: "Só o host olha agora",
  subtitle: "Todo mundo vira o rosto, inclusive da TV",
  hint: "A palavra só aparece enquanto você segura",
  hold: "Segure para ver",
  release: "Solte para esconder",
  paused: "O tempo está parado",
  close: "Fechar",
  enter: "Enter",
  esc: "Esc",
  tileShown: "{letter}, na mesa",
  tileHidden: "{letter}, escondida",
};

declare module "../../engine/types" {
  interface Messages {
    "ui-peek-word": typeof messages;
  }
}

export default messages;
