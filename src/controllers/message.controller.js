const service = require("../services/messageService");
const list = async (req, res) => { try { res.status(200).json({success: true, data: await service.list(req.params.connectionId, req.user.id, req.query.before)}); } catch (err) { res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not load messages"}); } };
const send = async (req, res) => { try { res.status(201).json({success: true, data: await service.send(req.params.connectionId, req.user.id, req.body?.body)}); } catch (err) { res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not send message"}); } };
const markRead = async (req, res) => { try { await service.markRead(req.params.connectionId, req.user.id); res.status(200).json({success: true}); } catch (err) { res.status(err.statusCode || 500).json({success: false, message: err.message || "Could not mark messages read"}); } };
module.exports = {list, send, markRead};
