export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    hasKey: Boolean(process.env.DEEPSEEK_API_KEY)
  });
}
