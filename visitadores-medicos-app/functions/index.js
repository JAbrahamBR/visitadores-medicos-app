const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

exports.crearUsuario = functions.https.onCall(async (data, context) => {
  try {
    const { email, password, nombre, rol, permisos } = data;

    if (!email || !password || !nombre || !rol) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Faltan datos obligatorios"
      );
    }

    const userRecord = await admin.auth().createUser({
      email,
      password,
    });

    const uid = userRecord.uid;

    await admin.firestore().collection("usuarios").doc(uid).set({
      uid,
      nombre,
      correo: email,
      rol,
      activo: true,
      permisos,
      createdAt: new Date().toISOString(),
    });

    return { ok: true, uid };
  } catch (error) {
    console.error("Error creando usuario:", error);

    throw new functions.https.HttpsError(
      "internal",
      error.message || "Error interno"
    );
  }
});
