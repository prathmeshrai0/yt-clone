# chai aur backend series

## Resources

- [Model Link](https://app.eraser.io/workspace/YtPqZ1VogxGy1jzIDkzj)
- [Video Playlist](https://www.youtube.com/watch?v=EH3vGeqeIAo&list=PLu71SKxNbfoBGh_8p_NS-ZAh6v7HhYqHW)
- [GitHub Repository](https://github.com/hiteshchoudhary/chai-backend)

Ques and ans

why environment varaibles are not loaded ?

use
import dotenv from "dotenv/config.js"
to directly run config.js instead of configuring it




In multer you can use upload.single to upload a single file but why do you use upload.fields to upload multiple files with max count 1 ?

if i use .single two times then when the first req is consumed then in that case it will populate the result in req.files and overall the req is been consumed so you cannot process other file

i.e. i have used multiple files upload

if you actually need to use .single then you need two post api requests





why need of async and promise in asyncHandler ?

return async (req, res, next) => // * its not mandatory to make it async , even express can work with both async and sync code, but its better to keep it async to await requestHandler whenever you need it .

Promise.resolve(requestHandler(req, res)).catch((err) => next(err)); // * this is for catching the error occur in any api like throw new ApiError for user already registered




why need to pass next to all apis ?

There is no need to pass it because we are not using / accepting in api's , but its better design approach