
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        return reject(new Error('FileReader did not return a string.'));
      }
      const result = reader.result.split(',')[1];
      if (!result) {
        return reject(new Error('Could not extract base64 data from file.'));
      }
      resolve(result);
    };
    reader.onerror = (error) => reject(error);
  });
};
