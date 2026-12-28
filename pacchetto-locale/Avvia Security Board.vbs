Set fso = CreateObject("Scripting.FileSystemObject")
sistema = fso.GetParentFolderName(WScript.ScriptFullName) & "\sistema\"
' 0 = nessuna finestra
CreateObject("WScript.Shell").Run """" & sistema & "node.exe"" """ & sistema & "avvia.mjs""", 0, False
